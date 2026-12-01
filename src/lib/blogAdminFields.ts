/* The SEO fields of a post as the admin screens send them. */
import { FIELD_LIMITS } from '@/lib/blogRules';
import { parseJsonLd, storeJsonLd } from '@/lib/jsonLd';

export interface SeoColumns {
  metaTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  schemaJson?: string;
}

/** Only the fields present in the request are returned, so a partial save leaves the rest alone. */
export function readSeoFields(data: Record<string, unknown>): { ok: true; columns: SeoColumns } | { ok: false; error: string } {
  const columns: SeoColumns = {};
  const labels = { metaTitle: 'Meta title', metaDescription: 'Meta description', focusKeyword: 'Focus keyword' } as const;

  for (const key of ['metaTitle', 'metaDescription', 'focusKeyword'] as const) {
    const value = data[key];
    if (value === undefined) continue;
    if (typeof value !== 'string') return { ok: false, error: `${labels[key]} must be text.` };
    if (value.trim().length > FIELD_LIMITS[key]) {
      return { ok: false, error: `${labels[key]} is longer than ${FIELD_LIMITS[key]} characters.` };
    }
    columns[key] = value.trim();
  }

  if (data.schema !== undefined) {
    const schema = parseJsonLd(data.schema);
    if (!schema.ok) return { ok: false, error: schema.error };
    columns.schemaJson = storeJsonLd(schema.items);
  }

  return { ok: true, columns };
}
