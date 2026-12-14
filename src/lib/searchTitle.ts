/*
 * The <title> of a page, as search engines see it.
 *
 * Two things make a weak title: results cut it off after about 70 characters, and one that only
 * repeats the headline on the page wastes the second chance to say something. So the brand suffix
 * is picked to fit: the long one when there is room, the short one when there is not.
 */

export const TITLE_LIMIT = 70;

const SHORT_SUFFIX = ' | Coral Room';
const ARTICLE_SUFFIXES = [' | The Coral Room Journal', SHORT_SUFFIX];
const BRAND_SUFFIX = /\s*\|\s*(The Coral Room Journal|The Coral Room|Coral Room)\s*$/i;

const sameText = (a: string, b: string) =>
  a.replace(/\s+/g, ' ').trim().toLowerCase() === b.replace(/\s+/g, ' ').trim().toLowerCase();

/** The base with the first suffix that keeps it within the limit, or the base alone. */
const withSuffix = (base: string, suffixes: string[]) =>
  base + (suffixes.find((suffix) => base.length + suffix.length <= TITLE_LIMIT) ?? '');

/**
 * A journal article's title. A title written by the editor is used as it is, unless it is too long
 * because of a brand suffix, or is just the headline again.
 */
export function articleTitle(post: { title: string; metaTitle?: string | null }): string {
  const custom = post.metaTitle?.trim();
  if (!custom) return withSuffix(post.title.trim(), ARTICLE_SUFFIXES);
  if (custom.length <= TITLE_LIMIT && !sameText(custom, post.title)) return custom;
  return withSuffix(custom.replace(BRAND_SUFFIX, ''), ARTICLE_SUFFIXES);
}

/** A fixed page's title: the brand is added when the title would only repeat the headline. */
export function pageTitle(title: string, headline: string): string {
  return sameText(title, headline) ? withSuffix(title.trim(), [SHORT_SUFFIX]) : title;
}
