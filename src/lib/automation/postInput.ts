/*
 * Turns a post sent by the connector or an import file into clean, validated fields.
 * Every problem is reported at once, in words the sender can act on.
 */
import { FIELD_LIMITS, SLUG_PATTERN, slugify } from '@/lib/blogRules';
import { articleText, prepareIncomingArticle, withoutEmbeddedImages, ARTICLE_TAG_LIST } from '@/lib/blogHtml';
import { parseJsonLd, storeJsonLd } from '@/lib/jsonLd';

export interface IncomingFields {
  title?: string;
  slug?: string;
  subtitle?: string;
  description?: string;
  badge?: string;
  category?: string;
  metaTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  contentHtml?: string;
  schemaJson?: string;
}

export interface ParsedInput {
  fields: IncomingFields;
  warnings: string[];
}

export type ParseResult = ({ ok: true } & ParsedInput) | { ok: false; errors: string[] };

type TextKey = Exclude<keyof IncomingFields, 'contentHtml' | 'schemaJson' | 'slug'>;

const TEXT_KEYS: TextKey[] = ['title', 'subtitle', 'description', 'badge', 'category', 'metaTitle', 'metaDescription', 'focusKeyword'];

/** Keys a caller may send that are handled elsewhere (publishing, identity) or are aliases. */
const OTHER_KEYS = [
  'slug', 'contentHtml', 'schema', 'excerpt', 'action', 'publishAt', 'id',
  // the cover, by link, as the picture itself, or as SVG; "coverImage" accepts any of them
  'coverImage', 'coverImageUrl', 'coverImageBase64', 'coverImageSvg',
];

const MIN_ARTICLE_TEXT = 200;

/** One line of plain text: control characters and line breaks become spaces. */
const oneLine = (value: string) => value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();

function droppedTags(html: string): string[] {
  const allowed = new Set([...ARTICLE_TAG_LIST, 'h1']);
  const found = new Set<string>();
  for (const m of Array.from(html.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)/g))) {
    const tag = m[1].toLowerCase();
    if (!allowed.has(tag)) found.add(tag);
  }
  return Array.from(found).sort();
}

export function parseIncomingPost(raw: unknown, mode: 'create' | 'update'): ParseResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, errors: ['The post must be a JSON object.'] };
  }
  const input = raw as Record<string, unknown>;
  const errors: string[] = [];
  const warnings: string[] = [];
  const fields: IncomingFields = {};

  const known = new Set<string>([...TEXT_KEYS, ...OTHER_KEYS]);
  const unknown = Object.keys(input).filter((k) => !known.has(k));
  if (unknown.length) warnings.push(`Ignored unknown field(s): ${unknown.slice(0, 10).join(', ')}.`);

  const readText = (key: string): string | undefined => {
    const value = input[key];
    if (value === undefined || value === null) return undefined;
    if (typeof value !== 'string') {
      errors.push(`${key} must be text.`);
      return undefined;
    }
    return value;
  };

  for (const key of TEXT_KEYS) {
    const value = readText(key);
    if (value === undefined) continue;
    const clean = oneLine(value);
    if (clean.length > FIELD_LIMITS[key]) errors.push(`${key} is longer than ${FIELD_LIMITS[key]} characters.`);
    else fields[key] = clean;
  }

  // "excerpt" is another name for the description; a meta description can stand in for it.
  const excerpt = readText('excerpt');
  if (excerpt !== undefined && !fields.description) {
    const clean = oneLine(excerpt);
    if (clean.length > FIELD_LIMITS.description) errors.push(`excerpt is longer than ${FIELD_LIMITS.description} characters.`);
    else fields.description = clean;
  }
  if (mode === 'create' && !fields.description && fields.metaDescription) fields.description = fields.metaDescription;

  const slug = readText('slug');
  if (slug !== undefined) {
    const clean = slug.trim().toLowerCase().replace(/^\/+(journal\/)?/, '').replace(/\/+$/, '');
    if (!SLUG_PATTERN.test(clean) || clean.length > FIELD_LIMITS.slug) {
      errors.push(`slug may use only lowercase letters, numbers and single hyphens (at most ${FIELD_LIMITS.slug} characters).`);
    } else fields.slug = clean;
  }

  const content = readText('contentHtml');
  if (content !== undefined) {
    // The limit is for the article itself. Pictures sent inside it (base64, drawings) are checked
    // when they are stored, and the request as a whole has its own size limit.
    const articleOnly = withoutEmbeddedImages(content);
    if (articleOnly.length > FIELD_LIMITS.contentHtml) {
      errors.push(`contentHtml is longer than ${FIELD_LIMITS.contentHtml.toLocaleString('en-US')} characters.`);
    } else {
      const removed = droppedTags(articleOnly);
      const clean = prepareIncomingArticle(content);
      if (articleText(clean).length < MIN_ARTICLE_TEXT) {
        errors.push(`contentHtml needs the full article as HTML (at least ${MIN_ARTICLE_TEXT} characters of text).`);
      } else {
        fields.contentHtml = clean;
        if (removed.length) warnings.push(`Removed unsupported HTML: ${removed.map((t) => `<${t}>`).join(' ')}.`);
      }
    }
  }

  if (input.schema !== undefined) {
    const schema = parseJsonLd(input.schema);
    if (!schema.ok) errors.push(schema.error);
    else fields.schemaJson = storeJsonLd(schema.items);
  }

  if (mode === 'create') {
    if (!fields.title) errors.push('title is required.');
    if (!fields.description) errors.push('A short description is required (send description, excerpt or metaDescription).');
    if (content === undefined) errors.push('contentHtml is required.');
    if (!fields.slug && slug === undefined && fields.title) {
      const generated = slugify(fields.title);
      if (generated) fields.slug = generated;
      else errors.push('slug is required because the title has no letters or numbers to build one from.');
    }
  } else {
    for (const key of ['title', 'description'] as const) {
      if (input[key] !== undefined && fields[key] === '') errors.push(`${key} cannot be empty.`);
    }
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, fields, warnings };
}
