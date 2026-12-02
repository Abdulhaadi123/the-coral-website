/*
 * Pictures that arrive from the connector (a cover, or pictures inside an article): the website
 * works out what was sent (src/lib/automation/imageSource.ts), downloads it if it is a link,
 * re-encodes it and keeps its own copy on S3. Whatever was sent, only the website's own WebP
 * file is ever stored or shown.
 *
 * Because the server fetches an address somebody else chose, the download is fenced in (against
 * server-side request forgery, e.g. reaching the cloud metadata service or the local network):
 *   - https on the standard port only, no user names in the address;
 *   - every address the host name resolves to must be public, and the connection is made to the
 *     address that was checked (the check happens inside the connection's own DNS lookup);
 *   - every redirect is checked the same way, at most three;
 *   - size, time and pixel limits; only real pictures are accepted, and the picture is
 *     re-encoded, so nothing but pixels is ever stored or served.
 * These checks protect the server and stay. What does NOT limit the sender any more: it may send
 * the picture itself (base64 or SVG, no public link needed), any common format, and any size.
 * Pictures are fitted to the website (WebP, under 550 KB) instead of being turned away.
 */
import { lookup as dnsLookup, type LookupAddress } from 'dns';
import https from 'https';
import { BlockList, isIP, type LookupFunction } from 'net';
import sharp from 'sharp';
import { isSiteImageUrl } from '@/lib/siteImage';
import { uploadToS3 } from '@/lib/s3';
import { STANDARD_IMAGE_MAX_BYTES, formatBytes } from '@/lib/uploadRules';
import { ImageError, checkSvg, readImageSource } from './imageSource';

export { ImageError };

export const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
export const MAX_LINK_LENGTH = 2000;
const MAX_PIXELS = 30_000_000; // decoding is memory-hungry and the server is small
const MAX_SVG_PIXELS = 25_000_000;
const TIMEOUT_MS = 20_000;
const MAX_REDIRECTS = 3;
const S3_FOLDER = 'coral-room/journal';

/** A picture that is already one of the site's own images needs no download. */
export const isOwnImageUrl = isSiteImageUrl;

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
        headers: { 'user-agent': 'CoralRoomBlog/1.0', accept: 'image/svg+xml,image/webp,image/avif,image/png,image/jpeg,image/gif' },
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

export async function downloadImage(
  link: string,
  requester: Requester = requestOverHttps,
  timeoutMs: number = TIMEOUT_MS
): Promise<Buffer> {
  const signal = AbortSignal.timeout(timeoutMs);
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

/** A cover is the banner and the card picture; a picture inside an article is shown in its column. */
export type ImageRole = 'cover' | 'inline';

/**
 * Width and quality steps, tried in order until the file fits the site's limit. `minWidth` is only
 * there to catch a mistake (an icon sent as a cover); a small picture is used, with a warning.
 */
const RULES = {
  cover: {
    steps: [[1920, 82], [1920, 72], [1600, 70], [1600, 60], [1280, 60], [1200, 50], [960, 40]],
    minWidth: 200,
    goodWidth: 1200,
    flatten: true, // the banner has a grey backdrop: transparency would show through
  },
  inline: {
    steps: [[1600, 82], [1600, 70], [1280, 62], [1000, 52], [800, 42]],
    minWidth: 16,
    goodWidth: 0,
    flatten: false,
  },
} as const satisfies Record<ImageRole, { steps: readonly (readonly [number, number])[]; minWidth: number; goodWidth: number; flatten: boolean }>;

/** sharp names AVIF "heif"; a GIF is used as its first picture. */
const RASTER_FORMATS = ['jpeg', 'png', 'webp', 'heif', 'gif'];

const startsWith = (b: Buffer, signature: number[], offset = 0) => signature.every((byte, i) => b[offset + i] === byte);

/**
 * Recognises the raster formats by their first bytes, so the decoder is only ever handed a format
 * the website accepts (and never one of the many others a picture library could open).
 */
export function looksLikeRaster(b: Buffer): boolean {
  return (
    startsWith(b, [0xff, 0xd8, 0xff]) || // JPEG
    startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) || // PNG
    startsWith(b, [0x47, 0x49, 0x46, 0x38]) || // GIF
    (startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8)) || // WebP
    startsWith(b, [0x66, 0x74, 0x79, 0x70], 4) // AVIF (an ISO "ftyp" box)
  );
}

const MAX_SVG_BYTES = 2 * 1_000_000;
const isSvgFile = (b: Buffer) => b.length <= MAX_SVG_BYTES && /<svg[\s>/]/i.test(b.toString('utf8'));

export async function prepareImage(source: Buffer, role: ImageRole = 'cover'): Promise<PreparedImage> {
  const rules = RULES[role];
  let input = source;
  let isSvg = false;

  if (!looksLikeRaster(input)) {
    if (!isSvgFile(input)) throw new ImageError('Only JPEG, PNG, WebP, AVIF, GIF or SVG images can be used.');
    // Checked before anything reads it: the drawing library never sees an SVG that was not vetted.
    input = Buffer.from(checkSvg(input.toString('utf8')), 'utf8');
    isSvg = true;
  }

  let meta: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>;
  try {
    meta = await sharp(input, { limitInputPixels: isSvg ? MAX_SVG_PIXELS : MAX_PIXELS, failOn: 'error' }).metadata();
  } catch (err) {
    const tooLarge = err instanceof Error && /pixel limit|exceeds/i.test(err.message);
    throw new ImageError(
      isSvg
        ? tooLarge
          ? 'The SVG is far too large in pixels. Use a viewBox like 0 0 1600 900 and no huge width or height.'
          : 'The SVG could not be read. Check that it is valid SVG (XML) with a closing </svg>.'
        : 'The file is not an image that can be used (or it is far too large in pixels).'
    );
  }
  if (!isSvg && (!meta.format || !RASTER_FORMATS.includes(meta.format))) {
    throw new ImageError('Only JPEG, PNG, WebP, AVIF, GIF or SVG images can be used.');
  }

  const [startWidth] = rules.steps[0];
  let density: number | undefined;
  if (isSvg) {
    const width = meta.width ?? 0;
    const height = meta.height ?? 0;
    if (!width || !height) {
      throw new ImageError('The SVG has no size. Give the <svg> a viewBox (for example viewBox="0 0 1600 900") or a width and height.');
    }
    if (width * height > MAX_SVG_PIXELS) {
      throw new ImageError(`The SVG is ${width}×${height} pixels, which is too large. Use a viewBox like 0 0 1600 900.`);
    }
    // Drawn near the final width, so lines and text stay sharp instead of being enlarged afterwards.
    if (width < startWidth) density = Math.min(300, Math.round((72 * startWidth) / width));
  }

  const open = () =>
    sharp(input, {
      limitInputPixels: isSvg ? MAX_SVG_PIXELS : MAX_PIXELS,
      failOn: 'error',
      ...(density ? { density } : {}),
    });

  for (const [maxWidth, quality] of rules.steps) {
    let result: { data: Buffer; info: { width: number; height: number } };
    try {
      let pipeline = open()
        .rotate() // apply the camera's orientation before the metadata is dropped
        .resize({ width: maxWidth, withoutEnlargement: !isSvg });
      if (rules.flatten) pipeline = pipeline.flatten({ background: '#ffffff' });
      result = await pipeline.webp({ quality }).toBuffer({ resolveWithObject: true });
    } catch {
      throw new ImageError(
        isSvg
          ? 'The SVG could not be drawn. Check that it is valid SVG.'
          : 'The image could not be processed. It may be damaged or too large in pixels.'
      );
    }
    const { data, info } = result;
    if (info.width < rules.minWidth) {
      throw new ImageError(
        role === 'cover'
          ? `The cover image is only ${info.width} pixels wide. Use one at least 800 pixels wide (1600x900 is best).`
          : `The picture is only ${info.width} pixels wide.`
      );
    }
    if (data.length > STANDARD_IMAGE_MAX_BYTES) continue;

    const warnings: string[] = [];
    if (rules.goodWidth && info.width < rules.goodWidth) {
      warnings.push(`The cover is ${info.width} pixels wide and may look soft on large screens.`);
    }
    if (role === 'cover') {
      const ratio = info.width / info.height;
      if (ratio < 1.4 || ratio > 2.2) {
        warnings.push(`The cover is ${info.width}×${info.height}. It is shown whole, in its own shape; 16:9 looks best.`);
      }
    }
    if ((meta.pages ?? 1) > 1) warnings.push('The image is animated; only its first picture is used.');
    return { buffer: data, width: info.width, height: info.height, warnings };
  }
  throw new ImageError(`The image could not be reduced below ${formatBytes(STANDARD_IMAGE_MAX_BYTES)}. Use a simpler one.`);
}

/** The cover as it was first called. */
export const prepareCover = (source: Buffer) => prepareImage(source, 'cover');

export interface CoverDeps {
  download: (link: string) => Promise<Buffer>;
  upload: typeof uploadToS3;
}

const defaultDeps: CoverDeps = { download: (link) => downloadImage(link), upload: uploadToS3 };

export interface ImportedImage {
  /** The website's own address for the stored picture. */
  url: string;
  width: number;
  height: number;
  warnings: string[];
}

/**
 * Turns whatever was sent (link, data: address, base64 or SVG markup) into a picture the website
 * owns. `name` becomes the start of the stored file's name.
 */
export async function importImage(
  input: string,
  options: { name: string; role: ImageRole },
  deps: CoverDeps = defaultDeps
): Promise<ImportedImage> {
  const source = readImageSource(input);
  const bytes =
    source.kind === 'link' ? await deps.download(source.link) : source.kind === 'svg' ? Buffer.from(source.svg, 'utf8') : source.bytes;
  const prepared = await prepareImage(bytes, options.role);
  try {
    const stored = await deps.upload(prepared.buffer, `${options.name}.webp`, 'image/webp', S3_FOLDER);
    return { url: stored.url, width: prepared.width, height: prepared.height, warnings: prepared.warnings };
  } catch (err) {
    console.error('[automation] could not store an image:', err);
    throw new ImageError('The website could not store the image. Try again later, or leave it out.');
  }
}

/** Turns what was sent as the cover into an image address the website owns. */
export async function importCoverImage(
  input: string,
  slug: string,
  deps: CoverDeps = defaultDeps
): Promise<{ url: string; warnings: string[] }> {
  const text = input.trim();
  if (isOwnImageUrl(text)) return { url: text, warnings: [] };
  const { url, warnings } = await importImage(text, { name: `${slug}-cover`, role: 'cover' }, deps);
  return { url, warnings };
}
