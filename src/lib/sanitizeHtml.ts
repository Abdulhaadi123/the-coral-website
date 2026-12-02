/*
 * Allowlist HTML cleaner for rich text. `cleanHtmlWith` is the engine (blog articles use it through
 * blogHtml.ts); `sanitizeHtml` is the stricter preset for page copy such as the Privacy Policy.
 *
 * The rich text editor (TipTap) only produces a small set of tags, so everything outside that set
 * is dropped: the tags of unknown elements are removed (their text is kept), and the content of
 * script/style/embed-like elements is removed entirely. Attributes are rebuilt from scratch —
 * only a link's href/target/rel and a text colour survive — so no event handler, class or
 * javascript: URL can get through. Runs on the server for every save.
 */

const ALLOWED_TAGS = new Set([
  'p', 'br', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's',
  'a', 'ul', 'ol', 'li', 'blockquote', 'span',
]);

/** Elements removed together with everything inside them. */
const DROP_WITH_CONTENT = ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript', 'textarea', 'select', 'title', 'head', 'frameset'];

// A site path is "/x" — not "//host" nor "/\host", which browsers read as "//host".
const SAFE_HREF = /^(https?:\/\/|mailto:|tel:|\/(?![\/\\])|#)/i;
const SAFE_COLOR = /^\s*color\s*:\s*(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\))\s*;?\s*$/i;

const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", colon: ':', tab: '\t', newline: '\n', nbsp: ' ' };

/** Decodes the entities a browser would decode inside an attribute value. */
export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (match, body: string) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? match;
  });
}

export const escapeAttr = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeText = (value: string) => value.replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Tags that never have content or a closing tag. */
const VOID_TAGS = new Set(['br', 'hr', 'img']);

export function parseAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source))) {
    const name = m[1].toLowerCase();
    if (!(name in attrs)) attrs[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

/** Rebuilds the only attributes that survive: a link's destination and a text colour. */
export function cleanAttributes(tag: string, attrs: Record<string, string>): string {
  if (tag === 'a') {
    // Control characters and whitespace are ignored by browsers when reading a URL scheme.
    const href = (attrs.href ?? '').replace(/[\u0000- \u007f-\u009f]/g, '');
    let out = SAFE_HREF.test(href) ? ` href="${escapeAttr(href)}"` : '';
    if (attrs.target === '_blank') out += ' target="_blank" rel="noopener noreferrer"';
    return out;
  }
  if (tag === 'span' && attrs.style && SAFE_COLOR.test(attrs.style)) {
    return ` style="${escapeAttr(attrs.style.trim())}"`;
  }
  return '';
}

/**
 * The engine behind every rich-text cleaner on the site. The output can only ever contain the
 * allowed tags (rebuilt with the attributes `attributesFor` returns) and escaped text — nothing
 * from the input is copied through as markup. `attributesFor` may return null to refuse a tag
 * altogether (an image that does not point at the site's own storage, say): the tag is then left
 * out and, for tags with content, the content is kept.
 */
export function cleanHtmlWith(
  input: string,
  allowedTags: ReadonlySet<string>,
  attributesFor: (tag: string, attrs: Record<string, string>) => string | null
): string {
  let html = input.replace(/<!--[\s\S]*?(-->|$)/g, '');
  for (const tag of DROP_WITH_CONTENT) {
    html = html.replace(new RegExp(`<${tag}\\b[\\s\\S]*?(<\\/${tag}\\s*>|$)`, 'gi'), '');
  }

  // The result is written straight into the page, so every tag is balanced: an unclosed <a> or
  // <strong> would otherwise carry on into the rest of the page.
  const out: string[] = [];
  const open: string[] = [];
  const tagRe = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b((?:[^<>"']|"[^"]*"|'[^']*')*)>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html))) {
    out.push(escapeText(html.slice(last, m.index)));
    last = tagRe.lastIndex;
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    if (!allowedTags.has(tag)) continue;
    if (VOID_TAGS.has(tag)) {
      if (closing) continue;
      // <br> and <hr> carry no attributes; an <img> is only as good as the attributes built for it.
      const attributes = tag === 'img' ? attributesFor(tag, parseAttributes(m[3])) : '';
      if (attributes !== null) out.push(`<${tag}${attributes}>`);
      continue;
    }
    if (!closing) {
      const attributes = attributesFor(tag, parseAttributes(m[3]));
      if (attributes === null) continue; // refused: the tag goes, what is inside it stays
      out.push(`<${tag}${attributes}>`);
      open.push(tag);
      continue;
    }
    const at = open.lastIndexOf(tag);
    if (at < 0) continue; // a closing tag with nothing to close
    while (open.length > at) out.push(`</${open.pop()}>`);
  }
  out.push(escapeText(html.slice(last)));
  while (open.length) out.push(`</${open.pop()}>`);
  return out.join('');
}

export function sanitizeHtml(input: string): string {
  return cleanHtmlWith(input, ALLOWED_TAGS, cleanAttributes);
}
