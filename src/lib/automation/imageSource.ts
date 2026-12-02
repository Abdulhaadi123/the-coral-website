/*
 * What Claude (or an import file) sent as "the image", worked out without touching the network:
 *   - a web link to a picture;
 *   - a picture sent inside the request itself, as a data: address or as plain base64;
 *   - SVG markup that Claude wrote, as text (the practical way for Claude to make an image of its
 *     own: charts, diagrams and illustrated covers are only a few kilobytes of text).
 *
 * SVG is the one format that can carry more than pixels, so it is checked before it is drawn.
 * Nothing from it is ever stored or served as SVG; it is drawn once into a WebP picture. The
 * checks keep that drawing step from reaching anything outside the file (other files, web
 * addresses) or from being abused (entity bombs, scripts).
 */

/** A problem the sender can understand and fix. */
export class ImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageError';
  }
}

export type ImageSource =
  | { kind: 'link'; link: string }
  | { kind: 'bytes'; bytes: Buffer }
  | { kind: 'svg'; svg: string };

/** The most image data one request may carry inside itself (after base64 is decoded). */
export const MAX_SENT_IMAGE_BYTES = 6 * 1024 * 1024;
export const MAX_SVG_CHARS = 1_000_000;

const BASE64_BODY = /^[A-Za-z0-9+/_-]+={0,2}$/;
/** Anything with an <svg> element near its start is handed to the SVG checks, which say what is wrong with it. */
const SVG_START = /^[\s\S]{0,5000}?<svg[\s>/]/i;

function percentDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function decodeBase64(payload: string): Buffer {
  const compact = payload.replace(/\s+/g, '');
  if (!BASE64_BODY.test(compact)) throw new ImageError('The picture data is not valid base64.');
  // 3 bytes per 4 characters: refuse before allocating anything large.
  if (Math.floor((compact.length * 3) / 4) > MAX_SENT_IMAGE_BYTES) {
    throw new ImageError(
      `The picture sent inside the request is larger than ${MAX_SENT_IMAGE_BYTES / 1024 / 1024} MB. Send a smaller one, or send a link to it.`
    );
  }
  return Buffer.from(compact, 'base64');
}

function fromDataAddress(text: string): ImageSource {
  const match = /^data:([^,]*),([\s\S]*)$/i.exec(text);
  if (!match) throw new ImageError('That is not a valid data: address (data:image/png;base64,....).');
  const meta = match[1].toLowerCase();
  const payload = match[2];
  const base64 = /;base64$/.test(meta);
  const mime = meta.replace(/;base64$/, '').split(';')[0];

  if (mime && !mime.startsWith('image/')) throw new ImageError(`A data: address must hold an image, not ${mime}.`);
  if (mime === 'image/svg+xml' || mime === 'image/svg') {
    const svg = base64 ? decodeBase64(payload).toString('utf8') : percentDecode(payload);
    return { kind: 'svg', svg };
  }
  if (!base64) throw new ImageError('A picture in a data: address must be base64 encoded.');
  return { kind: 'bytes', bytes: decodeBase64(payload) };
}

/**
 * Works out what a single piece of text is: a link, a data: address, SVG markup or bare base64.
 * Anything else is explained, so the sender knows what to send instead.
 */
export function readImageSource(raw: string): ImageSource {
  const text = raw.replace(/^﻿/, '').trim();
  if (!text) throw new ImageError('The image is empty.');

  if (/^https?:\/\//i.test(text)) return { kind: 'link', link: text };
  if (/^data:/i.test(text)) return fromDataAddress(text);
  if (SVG_START.test(text)) return { kind: 'svg', svg: text };

  const compact = text.replace(/\s+/g, '');
  if (compact.length >= 64 && BASE64_BODY.test(compact)) return { kind: 'bytes', bytes: decodeBase64(compact) };

  throw new ImageError(
    'The image must be a link (https://…), a data: address, SVG markup (<svg …>…</svg>) or the picture file encoded as base64.'
  );
}

/* ── SVG ──────────────────────────────────────────────────────────────────── */

/** HTML names that XML does not know, which SVG written by hand often contains. */
const HTML_ENTITIES: Record<string, number> = {
  nbsp: 160, copy: 169, reg: 174, trade: 8482, deg: 176, plusmn: 177, times: 215, middot: 183, bull: 8226,
  mdash: 8212, ndash: 8211, hellip: 8230, lsquo: 8216, rsquo: 8217, ldquo: 8220, rdquo: 8221, laquo: 171, raquo: 187,
  larr: 8592, rarr: 8594, uarr: 8593, darr: 8595, euro: 8364, pound: 163, cent: 162, yen: 165, frac12: 189, hearts: 9829,
};
const XML_ENTITIES = new Set(['amp', 'lt', 'gt', 'quot', 'apos']);

/** Makes hand-written SVG valid XML: named HTML entities become numbers, a bare "&" becomes "&amp;". */
function repairEntities(svg: string): string {
  const named = svg.replace(/&([A-Za-z][A-Za-z0-9]*);/g, (match, name: string) => {
    if (XML_ENTITIES.has(name)) return match;
    const code = HTML_ENTITIES[name.toLowerCase()];
    if (code === undefined) throw new ImageError(`The SVG uses the entity &${name}; which SVG does not support. Write the character itself.`);
    return `&#${code};`;
  });
  return named.replace(/&(?!#\d+;|#x[0-9a-fA-F]+;|[A-Za-z][A-Za-z0-9]*;)/g, '&amp;');
}

/** An address inside the file, or a small embedded picture: the only things an SVG may refer to. */
const INSIDE_THE_FILE = /^(?:#|data:image\/(?:png|jpe?g|webp|gif);base64,)/i;

const REFUSED: [RegExp, string][] = [
  [/<!doctype[^>]*\[/i, 'a DOCTYPE with declarations inside it'],
  [/<!entity/i, 'entity definitions'],
  [/<script\b/i, 'a <script> element'],
  [/<foreignobject\b/i, '<foreignObject> (use <text> for text)'],
  [/<(?:iframe|embed|object)\b/i, 'embedded content'],
  [/@import\b/i, 'an @import rule'],
];

/**
 * Returns SVG text that is safe to draw, or explains what must change. Added where missing: the
 * namespace declarations a standalone SVG file needs (SVG pasted from a web page often lacks them).
 */
export function checkSvg(input: string): string {
  const original = input.replace(/^﻿/, '').trim();
  if (original.length > MAX_SVG_CHARS) throw new ImageError(`The SVG is larger than ${MAX_SVG_CHARS.toLocaleString('en-US')} characters. Simplify it.`);
  // Exports from drawing programs start with a plain "<!DOCTYPE svg …>" line; it carries nothing
  // the drawing needs, and without it nothing can be fetched or defined from the file's header.
  const text = original.replace(/<!doctype\s+svg[^>[]*>/gi, '');

  const root = /<svg\b[^>]*>/i.exec(text);
  if (!root) throw new ImageError('That is not SVG: there is no <svg> element.');

  // The refusals are checked on the original, so a DOCTYPE with declarations is still caught.
  for (const [pattern, what] of REFUSED) {
    if (pattern.test(original)) throw new ImageError(`The SVG contains ${what}, which is not allowed.`);
  }
  // Inside a tag only: ordinary text such as "stay online = more leads" is not an event handler.
  if (/<[a-z][^>]*\son[a-z]+\s*=\s*["']/i.test(text)) {
    throw new ImageError('The SVG contains event handlers (onclick …), which are not allowed.');
  }

  // Nothing may be loaded from elsewhere: no linked files, no web addresses, no linked fonts.
  for (const m of Array.from(text.matchAll(/\b(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi))) {
    if (!INSIDE_THE_FILE.test((m[1] ?? m[2] ?? '').trim())) {
      throw new ImageError('The SVG links to another file or web address. Pictures must be embedded as base64 data: addresses, or left out.');
    }
  }
  for (const m of Array.from(text.matchAll(/url\(\s*(["']?)([^"')]*)\1\s*\)/gi))) {
    if (!INSIDE_THE_FILE.test(m[2].trim())) {
      throw new ImageError('The SVG loads something from outside itself (url(…)). Only references to its own parts, such as url(#gradient), are allowed.');
    }
  }

  let svg = repairEntities(text);
  if (!/\sxmlns\s*=/i.test(root[0])) svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  if (/\sxlink:/i.test(svg) && !/\sxmlns:xlink\s*=/i.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  }
  return svg;
}
