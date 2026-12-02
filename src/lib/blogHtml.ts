/*
 * Cleaner for blog article bodies. Article HTML is written straight into the public page, so it
 * is cleaned on the server on EVERY write: admin editor, JSON import and the Claude connector.
 * Built on the engine in sanitizeHtml.ts; it additionally allows what an article needs
 * (tables, code, dividers, pictures). Scripts, styles, classes and event handlers never survive.
 *
 * A picture survives only when it is one of the website's own images (src/lib/siteImage.ts), and
 * is rebuilt with nothing but its address, description and size. A picture from anywhere else is
 * first downloaded and stored by the website (src/lib/automation/articleImages.ts), which swaps
 * its address for the stored copy; if that did not happen, the picture is simply left out.
 */
import { cleanAttributes, cleanHtmlWith, escapeAttr } from '@/lib/sanitizeHtml';
import { isSiteImageUrl } from '@/lib/siteImage';

const ARTICLE_TAGS: ReadonlySet<string> = new Set([
  'p', 'br', 'hr', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's',
  'a', 'ul', 'ol', 'li', 'blockquote', 'span', 'code', 'pre',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'img',
]);

/** Listed in the connector's instructions so Claude writes HTML that survives intact. */
export const ARTICLE_TAG_LIST = Array.from(ARTICLE_TAGS);

const MAX_SPAN = 20;
export const MAX_ALT_LENGTH = 250;
const MAX_IMAGE_SIDE = 8000;

/** The description of a picture for people who cannot see it: one line of plain text. */
export function cleanAltText(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_ALT_LENGTH);
}

function imageAttributes(attrs: Record<string, string>): string | null {
  const src = (attrs.src ?? '').trim();
  if (!isSiteImageUrl(src)) return null;

  let out = ` src="${escapeAttr(src)}" alt="${escapeAttr(cleanAltText(attrs.alt ?? ''))}"`;
  for (const name of ['width', 'height'] as const) {
    const n = Number(attrs[name]);
    if (Number.isInteger(n) && n >= 1 && n <= MAX_IMAGE_SIDE) out += ` ${name}="${n}"`;
  }
  return `${out} loading="lazy" decoding="async"`;
}

function articleAttributes(tag: string, attrs: Record<string, string>): string | null {
  if (tag === 'img') return imageAttributes(attrs);
  if (tag === 'td' || tag === 'th') {
    let out = '';
    for (const name of ['colspan', 'rowspan'] as const) {
      const n = Number(attrs[name]);
      if (Number.isInteger(n) && n > 1 && n <= MAX_SPAN) out += ` ${name}="${n}"`;
    }
    return out;
  }
  return cleanAttributes(tag, attrs);
}

export function sanitizeArticleHtml(input: string): string {
  return cleanHtmlWith(input, ARTICLE_TAGS, articleAttributes);
}

/**
 * For articles that arrive from outside the editor. The page already prints the post title as its
 * only H1, so a leading H1 (a repeat of the title) is removed and any other H1 becomes an H2.
 */
export function prepareIncomingArticle(input: string): string {
  const withoutTitle = input.replace(/^\s*<h1\b[^>]*>[\s\S]*?<\/h1\s*>/i, '');
  const demoted = withoutTitle.replace(/<(\/?)h1\b/gi, '<$1h2');
  return sanitizeArticleHtml(demoted).trim();
}

/** The visible text of an article, for "is there really any content here?" checks. */
export function articleText(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Wraps each table so a wide one scrolls sideways on a phone instead of stretching the page.
 * Safe as a string replace because stored HTML is sanitised: tags are balanced and bare.
 */
export function wrapTables(html: string): string {
  return html.replace(/<table>/g, '<div class="journal-table"><table>').replace(/<\/table>/g, '</table></div>');
}

/** A picture in article HTML as written by the sender: an <img> tag, or a whole inline <svg> drawing. */
export interface ArticleImageSpot {
  kind: 'img' | 'svg';
  start: number;
  /** One past the last character. */
  end: number;
  markup: string;
}

const QUOTED_TAG_BODY = `(?:[^<>"']|"[^"]*"|'[^']*')*`;

/**
 * Finds the pictures in raw article HTML, in order. An <svg> runs to its matching </svg> (drawings
 * can nest), and what is inside it is not searched again. A tag that is cut off is skipped: the
 * cleaner removes anything it cannot understand.
 */
export function findArticleImages(html: string): ArticleImageSpot[] {
  const spots: ArticleImageSpot[] = [];
  const opening = /<(img|svg)\b/gi;
  let found: RegExpExecArray | null;

  while ((found = opening.exec(html))) {
    const start = found.index;

    if (found[1].toLowerCase() === 'img') {
      const tag = new RegExp(`<img\\b${QUOTED_TAG_BODY}>`, 'gi');
      tag.lastIndex = start;
      const whole = tag.exec(html);
      if (!whole || whole.index !== start) continue;
      const end = start + whole[0].length;
      spots.push({ kind: 'img', start, end, markup: whole[0] });
      opening.lastIndex = end;
      continue;
    }

    const tags = new RegExp(`<(\\/?)svg\\b${QUOTED_TAG_BODY}>`, 'gi');
    tags.lastIndex = start;
    let depth = 0;
    let end = html.length; // an <svg> that is never closed runs to the end, as the cleaner treats it
    let tag: RegExpExecArray | null;
    while ((tag = tags.exec(html))) {
      if (tag[1]) depth--;
      else if (!/\/\s*>$/.test(tag[0])) depth++;
      if (depth <= 0) {
        end = tag.index + tag[0].length;
        break;
      }
    }
    spots.push({ kind: 'svg', start, end, markup: html.slice(start, end) });
    opening.lastIndex = end;
  }
  return spots;
}

/**
 * The article without the bulk of its pictures: each <svg> drawing is dropped and each <img> is
 * reduced to a bare tag. Used to judge the article itself (its length, the tags it uses) rather
 * than the size of the pictures inside it.
 */
export function withoutEmbeddedImages(html: string): string {
  let out = '';
  let last = 0;
  for (const spot of findArticleImages(html)) {
    out += html.slice(last, spot.start) + (spot.kind === 'img' ? '<img>' : '');
    last = spot.end;
  }
  return out + html.slice(last);
}

const decodeAttr = (value: string) =>
  value.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/**
 * Stored article HTML, ready to show: tables wrapped, and every picture's address passed through
 * `mapImage` (the public page serves them through the CDN, the admin through its own proxy).
 * Safe as a string replace for the same reason as wrapTables: stored <img> tags are canonical.
 */
export function renderArticleHtml(html: string, mapImage: (src: string) => string = (src) => src): string {
  return wrapTables(html).replace(
    /(<img\b[^>]*?\ssrc=")([^"]*)(")/g,
    (_match, before: string, src: string, after: string) => `${before}${escapeAttr(mapImage(decodeAttr(src)))}${after}`
  );
}
