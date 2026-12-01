/*
 * Structured data (JSON-LD) attached to a blog post. It is stored as normalised JSON and written
 * into the page with `serializeJsonLd`, so whatever was submitted can never break out of its
 * <script> element. Only schema.org objects are accepted.
 */

export const MAX_SCHEMA_CHARS = 50_000;
const MAX_SCHEMA_ITEMS = 10;

export type JsonLdObject = Record<string, unknown>;
export type JsonLdResult = { ok: true; items: JsonLdObject[] } | { ok: false; error: string };

const fail = (error: string): JsonLdResult => ({ ok: false, error });

const isObject = (value: unknown): value is JsonLdObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Accepts the usual ways schema arrives: an object, a list, JSON text, or <script> blocks. */
function toCandidates(input: unknown): unknown[] | string {
  if (typeof input !== 'string') return Array.isArray(input) ? input : [input];

  const text = input.trim();
  if (!text) return [];
  const blocks = Array.from(text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi), (m) => m[1].trim());
  const sources = blocks.length ? blocks : [text];
  const out: unknown[] = [];
  for (const source of sources) {
    try {
      const parsed = JSON.parse(source);
      if (Array.isArray(parsed)) out.push(...parsed);
      else out.push(parsed);
    } catch {
      return 'Structured data is not valid JSON.';
    }
  }
  return out;
}

export function parseJsonLd(input: unknown): JsonLdResult {
  if (input === undefined || input === null || input === '') return { ok: true, items: [] };

  const candidates = toCandidates(input);
  if (typeof candidates === 'string') return fail(candidates);
  if (candidates.length > MAX_SCHEMA_ITEMS) return fail(`Structured data can hold at most ${MAX_SCHEMA_ITEMS} items.`);

  const items: JsonLdObject[] = [];
  for (const item of candidates) {
    if (!isObject(item)) return fail('Each structured data item must be a JSON object.');
    const context = item['@context'];
    if (typeof context !== 'string' || !/^https?:\/\/(www\.)?schema\.org\/?$/i.test(context)) {
      return fail('Each structured data item needs "@context": "https://schema.org".');
    }
    const type = item['@type'];
    const hasType = typeof type === 'string' ? type.length > 0 : Array.isArray(type) && type.length > 0;
    if (!hasType && !Array.isArray(item['@graph'])) return fail('Each structured data item needs an "@type".');
    items.push(item);
  }

  if (JSON.stringify(items).length > MAX_SCHEMA_CHARS) {
    return fail(`Structured data is too large (limit ${MAX_SCHEMA_CHARS.toLocaleString('en-US')} characters).`);
  }
  return { ok: true, items };
}

/** The database form: "" for none, otherwise a JSON array. */
export function storeJsonLd(items: JsonLdObject[]): string {
  return items.length ? JSON.stringify(items) : '';
}

/** Back from the database. A damaged value yields nothing rather than breaking the page. */
export function readJsonLd(stored: string): JsonLdObject[] {
  if (!stored) return [];
  const parsed = parseJsonLd(stored);
  return parsed.ok ? parsed.items : [];
}

/** Pretty-printed, for the admin's text box. */
export function formatJsonLd(stored: string): string {
  const items = readJsonLd(stored);
  if (!items.length) return '';
  return JSON.stringify(items.length === 1 ? items[0] : items, null, 2);
}

/** Safe to place inside <script type="application/ld+json">: "<" can never end the element. */
export function serializeJsonLd(item: JsonLdObject): string {
  return JSON.stringify(item)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
