/*
 * Cleaner for blog article bodies. Article HTML is written straight into the public page, so it
 * is cleaned on the server on EVERY write: admin editor, JSON import and the Claude connector.
 * Built on the engine in sanitizeHtml.ts; it additionally allows what an article needs
 * (tables, code, dividers). Images, scripts, styles, classes and event handlers never survive.
 */
import { cleanAttributes, cleanHtmlWith } from '@/lib/sanitizeHtml';

const ARTICLE_TAGS: ReadonlySet<string> = new Set([
  'p', 'br', 'hr', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's',
  'a', 'ul', 'ol', 'li', 'blockquote', 'span', 'code', 'pre',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
]);

/** Listed in the connector's instructions so Claude writes HTML that survives intact. */
export const ARTICLE_TAG_LIST = Array.from(ARTICLE_TAGS);

const MAX_SPAN = 20;

function articleAttributes(tag: string, attrs: Record<string, string>): string {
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
