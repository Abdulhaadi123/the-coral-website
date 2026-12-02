/*
 * Pictures inside an article sent by the connector. Claude can put a picture into the article
 * three ways, and the website keeps its own copy of each one:
 *   - <img src="https://…">        a link: downloaded (see coverImage.ts for the safety limits);
 *   - <img src="data:image/…">     the picture itself, inside the request;
 *   - <svg …>…</svg>               a drawing Claude wrote: drawn once into a picture.
 * Each becomes <img src="(the website's own copy)" alt="…" width height>. Pictures that already
 * live on the website are left alone. The article is cleaned again afterwards (blogHtml.ts), which
 * keeps only addresses that belong to the website, so nothing can slip through unconverted.
 *
 * A picture that cannot be used stops the whole request, so a post never goes out with a hole in
 * it, and the sender is told which picture and why.
 */
import { createHash } from 'crypto';
import { cleanAltText, findArticleImages, type ArticleImageSpot } from '@/lib/blogHtml';
import { decodeEntities, escapeAttr, parseAttributes } from '@/lib/sanitizeHtml';
import { isSiteImageUrl } from '@/lib/siteImage';
import { uploadToS3 } from '@/lib/s3';
import { ImageError, downloadImage, importImage, type ImportedImage } from './coverImage';

/** Pictures one article may carry when they arrive inside the request. */
export const MAX_ARTICLE_IMAGES = 12;
/** All the downloading and drawing for one request, so it always answers before the connection gives up. */
const TIME_BUDGET_MS = 45_000;
const PER_DOWNLOAD_MS = 20_000;

export type ImportOne = (input: string, options: { name: string; remainingMs: number }) => Promise<ImportedImage>;

const importOneForReal: ImportOne = (input, { name, remainingMs }) =>
  importImage(
    input,
    { name, role: 'inline' },
    { download: (link) => downloadImage(link, undefined, Math.min(PER_DOWNLOAD_MS, remainingMs)), upload: uploadToS3 }
  );

/** What a drawing says about itself: its aria-label, or the text of its <title>. */
function describeDrawing(svg: string): string {
  const root = /^<svg\b((?:[^<>"']|"[^"]*"|'[^']*')*)>/i.exec(svg);
  const label = root ? parseAttributes(root[1])['aria-label'] : '';
  const title = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(svg)?.[1] ?? '';
  // The title's text is markup: &lt; in it means "<", and the finished alt text is escaped once, later.
  return label || decodeEntities(title.replace(/<[^>]*>/g, ' '));
}

const pictureTag = (image: ImportedImage, alt: string) =>
  `<img src="${escapeAttr(image.url)}" alt="${escapeAttr(alt)}" width="${image.width}" height="${image.height}">`;

/**
 * Returns the article with every picture the website does not already own swapped for the
 * website's own copy. Anything noteworthy (a missing description, a soft picture) goes to
 * `warnings`. Throws ImageError, naming the picture, when one cannot be used.
 */
export async function importArticleImages(
  html: string,
  slug: string,
  warnings: string[],
  importOne: ImportOne = importOneForReal
): Promise<string> {
  const spots: ArticleImageSpot[] = findArticleImages(html);
  if (!spots.length) return html;
  if (spots.length > MAX_ARTICLE_IMAGES) {
    throw new ImageError(
      `An article can hold at most ${MAX_ARTICLE_IMAGES} pictures sent this way, and this one has ${spots.length}. Use fewer.`
    );
  }

  const deadline = Date.now() + TIME_BUDGET_MS;
  const done = new Map<string, ImportedImage>(); // the same picture used twice is stored once

  const store = async (input: string, number: number): Promise<ImportedImage> => {
    const key = input.length > 400 ? createHash('sha256').update(input).digest('hex') : input;
    const known = done.get(key);
    if (known) return known;

    const remainingMs = deadline - Date.now();
    if (remainingMs < 2000) {
      throw new ImageError(`Picture ${number}: preparing the pictures took too long. Send fewer, or smaller ones.`);
    }
    try {
      const stored = await importOne(input, { name: `${slug}-picture-${number}`, remainingMs });
      done.set(key, stored);
      warnings.push(...stored.warnings.map((w) => `Picture ${number}: ${w}`));
      return stored;
    } catch (err) {
      if (err instanceof ImageError) throw new ImageError(`Picture ${number}: ${err.message}`);
      throw err;
    }
  };

  const parts: string[] = [];
  let last = 0;
  for (let index = 0; index < spots.length; index++) {
    const spot = spots[index];
    const number = index + 1;
    parts.push(html.slice(last, spot.start));
    last = spot.end;

    if (spot.kind === 'svg') {
      const alt = cleanAltText(describeDrawing(spot.markup));
      if (!alt) warnings.push(`Picture ${number} has no description. Give the <svg> an aria-label so people who cannot see it know what it shows.`);
      parts.push(pictureTag(await store(spot.markup, number), alt));
      continue;
    }

    const attributes = parseAttributes(spot.markup.replace(/^<img\b/i, '').replace(/\/?>$/, ''));
    const src = (attributes.src ?? '').trim();
    if (!src) throw new ImageError(`Picture ${number}: the <img> has no src.`);

    const alt = cleanAltText(attributes.alt ?? attributes.title ?? '');
    if (isSiteImageUrl(src)) {
      parts.push(spot.markup); // already the website's own: the cleaner will check it
      continue;
    }
    if (!alt) warnings.push(`Picture ${number} has no alt text. Describe it for people who cannot see it, and for search engines.`);
    parts.push(pictureTag(await store(src, number), alt));
  }
  parts.push(html.slice(last));
  return parts.join('');
}
