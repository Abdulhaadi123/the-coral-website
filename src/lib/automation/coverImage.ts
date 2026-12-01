/*
 * A cover image sent by the connector as a link. The website downloads it, re-encodes it and keeps
 * its own copy on S3.
 *
 * Because the server fetches an address somebody else chose, the download is fenced in (against
 * server-side request forgery, e.g. reaching the cloud metadata service or the local network):
 *   - https on the standard port only, no user names in the address;
 *   - every address the host name resolves to must be public, and the connection is made to the
 *     address that was checked (the check happens inside the connection's own DNS lookup);
 *   - every redirect is checked the same way, at most three;
 *   - size, time and pixel limits; only real JPEG, PNG, WebP or AVIF files are accepted, and the
 *     picture is re-encoded, so nothing but pixels is ever stored or served.
 */
import { lookup as dnsLookup, type LookupAddress } from 'dns';
import https from 'https';
import { BlockList, isIP, type LookupFunction } from 'net';
import sharp from 'sharp';
import { ASSET_BASE_URL, CDN_BASE_URL } from '@/lib/assets';
import { uploadToS3 } from '@/lib/s3';
import { STANDARD_IMAGE_MAX_BYTES, formatBytes } from '@/lib/uploadRules';

export const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
export const MAX_LINK_LENGTH = 2000;
const MAX_PIXELS = 30_000_000; // decoding is memory-hungry and the server is small
const MIN_WIDTH = 600;
const GOOD_WIDTH = 1200;
const TIMEOUT_MS = 20_000;
const MAX_REDIRECTS = 3;

/** A problem the sender can understand and fix. */
export class ImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageError';
  }
}

/** A cover that is already one of the site's own images needs no download. */
export function isOwnImageUrl(url: string): boolean {
  if (/^\/images\/[\w\-./ %()]+$/.test(url) && !url.includes('..')) return true;
  return [ASSET_BASE_URL, CDN_BASE_URL].some((base) => base && url.startsWith(`${base}/`));
}

/* ── Which addresses may be contacted ─────────────────────────────────────── */

const blockedV4 = new BlockList();
for (const [network, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) {
  blockedV4.addSubnet(network, bits, 'ipv4');
}

// For IPv6 only ordinary global addresses are allowed, minus the ranges that wrap other addresses.
const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
const blockedV6 = new BlockList();
for (const [network, bits] of [['2001::', 32], ['2001:db8::', 32], ['2002::', 16]] as const) {
  blockedV6.addSubnet(network, bits, 'ipv6');
}

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blockedV4.check(address, 'ipv4');
  if (family === 6) return globalV6.check(address, 'ipv6') && !blockedV6.check(address, 'ipv6');
  return false;
}

export function checkImageLink(raw: string): URL {
  if (raw.length > MAX_LINK_LENGTH) throw new ImageError('The image link is too long.');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ImageError('That is not a web address.');
  }
  if (url.protocol !== 'https:') throw new ImageError('The image link must start with https://.');
  if (url.username || url.password) throw new ImageError('The image link may not contain a user name or password.');
  if (url.port && url.port !== '443') throw new ImageError('The image link may not use a special port.');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host)) {
    if (!isPublicAddress(host)) throw new ImageError('That address is not a public website.');
  } else if (!host.includes('.') || /(^|\.)(localhost|local|internal)\.?$/i.test(host)) {
    throw new ImageError('That address is not a public website.');
  }
  return url;
}

export type Resolver = (
  hostname: string,
  callback: (error: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void
) => void;

const systemResolver: Resolver = (hostname, callback) => dnsLookup(hostname, { all: true }, callback);

/** The DNS lookup the connection itself uses: it refuses if any answer is not a public address. */
export function guardedLookup(resolve: Resolver = systemResolver): LookupFunction {
  return (hostname, options, callback) => {
    resolve(hostname, (error, addresses) => {
      const done = callback as (e: Error | null, address?: unknown, family?: number) => void;
      if (error) return done(new ImageError('The image link’s website could not be found.'));
      if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) {
        return done(new ImageError('That address is not a public website.'));
      }
      if (typeof options === 'object' && options.all) return done(null, addresses);
      done(null, addresses[0].address, addresses[0].family);
    });
  };
}

/* ── Downloading ──────────────────────────────────────────────────────────── */

export interface Reply {
  status: number;
  location?: string;
  contentType: string;
  body: Buffer;
}

export type Requester = (url: URL, signal: AbortSignal) => Promise<Reply>;

const requestOverHttps: Requester = (url, signal) =>
  new Promise((resolve, reject) => {
    const request = https.get(
      url,
      {
        agent: false, // a fresh connection, so every request passes through the guarded lookup
        lookup: guardedLookup(),
        signal,
        headers: { 'user-agent': 'CoralRoomBlog/1.0', accept: 'image/webp,image/avif,image/png,image/jpeg' },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        const contentType = String(response.headers['content-type'] ?? '');
        const head = { status, contentType, location: response.headers.location };
        if (status !== 200) {
          response.resume();
          return resolve({ ...head, body: Buffer.alloc(0) });
        }
        const tooLarge = () => {
          request.destroy();
          reject(new ImageError(`The image file is larger than ${formatBytes(MAX_SOURCE_BYTES)}.`));
        };
        if (Number(response.headers['content-length'] || 0) > MAX_SOURCE_BYTES) return tooLarge();
        const chunks: Buffer[] = [];
        let size = 0;
        response.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_SOURCE_BYTES) tooLarge();
          else chunks.push(chunk);
        });
        response.on('end', () => resolve({ ...head, body: Buffer.concat(chunks) }));
        response.on('error', reject);
      }
    );
    request.on('error', reject);
  });

export async function downloadImage(link: string, requester: Requester = requestOverHttps): Promise<Buffer> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = checkImageLink(link);

  for (let redirects = 0; ; redirects++) {
    let reply: Reply;
    try {
      reply = await requester(url, signal);
    } catch (err) {
      if (err instanceof ImageError) throw err;
      throw new ImageError(
        signal.aborted ? 'The image took too long to download.' : 'The image could not be downloaded from that link.'
      );
    }

    if ([301, 302, 303, 307, 308].includes(reply.status) && reply.location) {
      if (redirects >= MAX_REDIRECTS) throw new ImageError('The image link redirects too many times.');
      let next: string;
      try {
        next = new URL(reply.location, url).toString();
      } catch {
        throw new ImageError('The image link redirects to a bad address.');
      }
      url = checkImageLink(next);
      continue;
    }
    if (reply.status !== 200) {
      throw new ImageError(
        `The image link answered with error ${reply.status}. It must open for anyone, without signing in.`
      );
    }
    if (/^text\/html/i.test(reply.contentType)) {
      throw new ImageError('That link opens a web page, not an image file. Send the direct link to the file.');
    }
    if (reply.body.length > MAX_SOURCE_BYTES) {
      throw new ImageError(`The image file is larger than ${formatBytes(MAX_SOURCE_BYTES)}.`);
    }
    return reply.body;
  }
}

/* ── Preparing it for the website ─────────────────────────────────────────── */

export interface PreparedImage {
  buffer: Buffer;
  width: number;
  height: number;
  warnings: string[];
}

/** Width and quality steps, tried in order until the file fits the site's limit. */
const ENCODINGS = [[1920, 82], [1920, 72], [1600, 70], [1600, 60], [1280, 60], [1200, 50]] as const;

export async function prepareCover(source: Buffer): Promise<PreparedImage> {
  const open = () => sharp(source, { limitInputPixels: MAX_PIXELS });
  let format: string | undefined;
  try {
    format = (await open().metadata()).format;
  } catch {
    throw new ImageError('The file is not an image that can be used (or it is far too large in pixels).');
  }
  // sharp reports AVIF files as "heif".
  if (!format || !['jpeg', 'png', 'webp', 'heif'].includes(format)) {
    throw new ImageError('Only JPEG, PNG, WebP or AVIF images can be used.');
  }

  for (const [maxWidth, quality] of ENCODINGS) {
    let result: { data: Buffer; info: { width: number; height: number } };
    try {
      result = await open()
        .rotate() // apply the camera's orientation before the metadata is dropped
        .resize({ width: maxWidth, withoutEnlargement: true })
        .webp({ quality })
        .toBuffer({ resolveWithObject: true });
    } catch {
      throw new ImageError('The image could not be processed. It may be damaged or too large in pixels.');
    }
    const { data, info } = result;
    if (info.width < MIN_WIDTH) {
      throw new ImageError(`The image is only ${info.width} pixels wide. Use one at least 800 pixels wide.`);
    }
    if (data.length > STANDARD_IMAGE_MAX_BYTES) continue;

    const warnings: string[] = [];
    if (info.width < GOOD_WIDTH) warnings.push(`The cover is ${info.width} pixels wide and may look soft on large screens.`);
    const ratio = info.width / info.height;
    if (ratio < 1.4 || ratio > 2.2) {
      warnings.push(`The cover is ${info.width}×${info.height}. It is shown whole, in its own shape; 16:9 looks best.`);
    }
    return { buffer: data, width: info.width, height: info.height, warnings };
  }
  throw new ImageError(`The image could not be reduced below ${formatBytes(STANDARD_IMAGE_MAX_BYTES)}. Use a simpler one.`);
}

export interface CoverDeps {
  download: (link: string) => Promise<Buffer>;
  upload: typeof uploadToS3;
}

/** Turns a link into an image address the website owns. */
export async function importCoverImage(
  link: string,
  slug: string,
  deps: CoverDeps = { download: (l) => downloadImage(l), upload: uploadToS3 }
): Promise<{ url: string; warnings: string[] }> {
  if (isOwnImageUrl(link)) return { url: link, warnings: [] };

  const prepared = await prepareCover(await deps.download(link));
  try {
    const stored = await deps.upload(prepared.buffer, `${slug}-cover.webp`, 'image/webp', 'coral-room/journal');
    return { url: stored.url, warnings: prepared.warnings };
  } catch (err) {
    console.error('[automation] could not store a cover image:', err);
    throw new ImageError('The website could not store the image. Try again later, or leave the cover out.');
  }
}
