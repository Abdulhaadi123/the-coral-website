/*
 * The structured data (JSON-LD) a blog post's page carries.
 *
 * Two kinds go into every page:
 *   - the AUTOMATIC BlogPosting, built here from the post's own fields every time the page is
 *     rendered. Nobody writes or updates it: change the title, the cover, the description or the
 *     dates and it follows, and it exists for every post, old and new;
 *   - the CUSTOM schema stored with the post (a Service, a FAQPage, a BreadcrumbList …), pasted
 *     in the admin or sent by Claude with the article.
 *
 * If the custom schema brings its own article type (BlogPosting, Article, NewsArticle …) the
 * automatic one steps aside, so a page never describes the same article twice.
 */
import { assetUrl } from '@/lib/assets';
import { articleText } from '@/lib/blogHtml';
import { readJsonLd, schemaTypes, type JsonLdObject } from '@/lib/jsonLd';
import { BUSINESS, SITE_LOGO_PATH, SITE_NAME, SITE_URL } from '@/lib/site';

/** The fields of a post the schema is built from. */
export interface SchemaSource {
  slug: string;
  title: string;
  description: string;
  metaDescription?: string;
  image: string;
  contentHtml: string;
  category?: string;
  focusKeyword?: string;
  publishedAt: Date | string;
  updatedAt: Date | string;
  /** The custom schema as stored with the post ("" = none). */
  schemaJson: string;
}

/** Google's guidance for an article headline. */
const HEADLINE_MAX = 110;

/** Types that already describe the article itself. */
const ARTICLE_TYPES = ['BlogPosting', 'Article', 'NewsArticle', 'TechArticle', 'LiveBlogPosting'];

export const AUTOMATIC_SCHEMA_TYPE = 'BlogPosting';

export const articleUrl = (slug: string) => `${SITE_URL}/journal/${slug}`;

/** Structured data needs full addresses: a path on this site becomes one on the public origin. */
function absolute(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

const isoDate = (value: Date | string) => new Date(value).toISOString();

function wordCount(html: string): number {
  const text = articleText(html);
  return text ? text.split(' ').length : 0;
}

/** True when the schema already contains an item describing the article. */
export function hasArticleSchema(items: JsonLdObject[]): boolean {
  return schemaTypes(items).some((type) => ARTICLE_TYPES.includes(type));
}

export function buildBlogPostingSchema(post: SchemaSource): JsonLdObject {
  const url = articleUrl(post.slug);
  const words = wordCount(post.contentHtml);
  const image = post.image ? absolute(assetUrl(post.image)) : '';

  const schema: JsonLdObject = {
    '@context': 'https://schema.org',
    '@type': AUTOMATIC_SCHEMA_TYPE,
    '@id': `${url}#blogposting`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    url,
    headline: post.title.slice(0, HEADLINE_MAX),
    description: post.metaDescription || post.description,
    ...(image ? { image: [image] } : {}),
    datePublished: isoDate(post.publishedAt),
    dateModified: isoDate(post.updatedAt),
    author: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
    // The business behind every post, with its address and founding year (src/lib/site.ts), so
    // these details are on every article automatically and never pasted by hand.
    publisher: {
      '@type': BUSINESS.type,
      name: SITE_NAME,
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: absolute(assetUrl(SITE_LOGO_PATH)) },
      address: { '@type': 'PostalAddress', ...BUSINESS.address },
      foundingDate: BUSINESS.foundingDate,
    },
    isPartOf: { '@type': 'Blog', '@id': `${SITE_URL}/journal`, name: `${SITE_NAME} Journal`, url: `${SITE_URL}/journal` },
    inLanguage: 'en',
    ...(post.category ? { articleSection: post.category } : {}),
    ...(post.focusKeyword ? { keywords: post.focusKeyword } : {}),
    ...(words ? { wordCount: words } : {}),
  };
  return schema;
}

export interface PageSchema {
  /** Everything to write into the page, in order. */
  items: JsonLdObject[];
  /** Whether the automatic BlogPosting is among them. */
  automatic: boolean;
}

/** All the JSON-LD for one article page: the automatic BlogPosting (unless replaced) and the custom schema. */
export function pageSchema(post: SchemaSource): PageSchema {
  const custom = readJsonLd(post.schemaJson);
  if (hasArticleSchema(custom)) return { items: custom, automatic: false };
  return { items: [buildBlogPostingSchema(post), ...custom], automatic: true };
}

export interface SchemaSummary {
  /** Added by the website itself: ["BlogPosting"], or [] when the custom schema replaces it. */
  automatic: string[];
  /** The types in the schema stored with the post. */
  custom: string[];
}

/** What a post's page will carry, in words (for the admin and for what Claude is told). */
export function summarizeSchema(schemaJson: string): SchemaSummary {
  const custom = readJsonLd(schemaJson);
  return {
    automatic: hasArticleSchema(custom) ? [] : [AUTOMATIC_SCHEMA_TYPE],
    custom: schemaTypes(custom),
  };
}
