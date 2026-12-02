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

/**
 * What a document editor does to code when it is pasted from Word or Google Docs: curly double
 * quotes, non-breaking and zero-width spaces, and a trailing comma left behind by hand editing.
 * Only tried after the text failed to parse as it is, so valid JSON is never altered.
 */
function repair(source: string): string {
  return source
    .replace(/^﻿/, '')
    .replace(/[   ​‌‍⁠]/g, ' ')
    .replace(/[“”„‟]/g, '"')
    .replace(/,(\s*[}\]])/g, '$1');
}

/** The reason JSON.parse gave, without the engine's own prefix and without runaway length. */
function reason(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(/^JSON\.parse:\s*/i, '').slice(0, 160);
}

function parseText(source: string): { value: unknown } | { error: string } {
  try {
    return { value: JSON.parse(source) };
  } catch (first) {
    const repaired = repair(source);
    if (repaired !== source) {
      try {
        return { value: JSON.parse(repaired) };
      } catch {
        /* report the problem in what was actually pasted */
      }
    }
    return { error: reason(first) };
  }
}

/** A pasted code fence (```json … ```) is not part of the JSON. */
const unfenced = (text: string) => /^```[a-z]*[ \t]*\r?\n([\s\S]*?)\r?\n?```$/i.exec(text)?.[1].trim() ?? text;

/** Accepts the usual ways schema arrives: an object, a list, JSON text, or <script> blocks. */
function toCandidates(input: unknown): unknown[] | string {
  if (typeof input !== 'string') return Array.isArray(input) ? input : [input];

  const text = unfenced(input.trim());
  if (!text) return [];
  const blocks = Array.from(text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi), (m) => m[1].trim());
  const sources = blocks.length ? blocks : [text];
  const out: unknown[] = [];
  for (let index = 0; index < sources.length; index++) {
    const parsed = parseText(unfenced(sources[index]));
    if ('error' in parsed) {
      const where = sources.length > 1 ? `Schema block ${index + 1} is` : 'Structured data is';
      return `${where} not valid JSON (${parsed.error}).`;
    }
    if (Array.isArray(parsed.value)) out.push(...parsed.value);
    else out.push(parsed.value);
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

/** The schema.org types the items declare, looking inside "@graph" too: ["Service", "FAQPage"]. */
export function schemaTypes(items: JsonLdObject[]): string[] {
  const found: string[] = [];
  const visit = (item: unknown) => {
    if (!isObject(item)) return;
    const type = item['@type'];
    if (typeof type === 'string') found.push(type);
    else if (Array.isArray(type)) found.push(...type.filter((t): t is string => typeof t === 'string'));
    if (Array.isArray(item['@graph'])) item['@graph'].forEach(visit);
  };
  items.forEach(visit);
  return Array.from(new Set(found));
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
