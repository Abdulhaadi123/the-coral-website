/*
 * Which image addresses count as "this website's own". Kept free of Node-only imports so the
 * article cleaner (which also ends up in browser bundles) and the server can share one rule.
 *
 * An image is the website's own when it is one of the files shipped in /images, or it lives on
 * the asset host / CDN / storage bucket the website itself uploads to. Only such addresses are
 * ever written into an article: a picture from anywhere else is first downloaded and stored by
 * the website (see src/lib/automation/), so a post can never hotlink, track visitors through, or
 * break with somebody else's server.
 */
import { ASSET_BASE_URL, CDN_BASE_URL } from '@/lib/assets';

const MAX_LENGTH = 2000;

/** Nothing that could end an attribute value or a tag, and no spaces. */
const SAFE_CHARACTERS = /^[^\s"'<>`\\]+$/;

/** https://<bucket>.s3.<region>.amazonaws.com/<key>: the bucket's own address. */
const BUCKET_HOST = /^https:\/\/([a-z0-9][a-z0-9.-]*)\.s3[.-][a-z0-9-]+\.amazonaws\.com\/./i;

export function isSiteImageUrl(url: string): boolean {
  if (typeof url !== 'string' || !url || url.length > MAX_LENGTH) return false;

  // A file shipped with the site. Spaces and brackets occur in some existing file names.
  if (url.startsWith('/images/')) return /^\/images\/[\w\-./ %()]+$/.test(url) && !url.includes('..');

  if (!SAFE_CHARACTERS.test(url)) return false;
  if ([ASSET_BASE_URL, CDN_BASE_URL].some((base) => base && url.startsWith(`${base}/`))) return true;

  // With no asset host configured, uploads are addressed at the bucket itself.
  const bucket = process.env.AWS_S3_BUCKET;
  const match = bucket ? BUCKET_HOST.exec(url) : null;
  return Boolean(match && bucket && match[1].toLowerCase() === bucket.toLowerCase());
}
