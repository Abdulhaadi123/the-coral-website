import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBlogPostingSchema, hasArticleSchema, pageSchema, summarizeSchema, type SchemaSource } from '@/lib/blogSchema';
import { parseJsonLd, storeJsonLd } from '@/lib/jsonLd';

const post: SchemaSource = {
  slug: 'seo-services-lahore',
  title: 'SEO Services in Lahore That Bring Real Enquiries',
  description: 'Looking for SEO services in Lahore that do more than send monthly reports?',
  metaDescription: '',
  image: 'https://cdn.coral.test/web/coral-room/journal/seo-cover-ab12.webp',
  contentHtml: '<h2>What do our SEO services include?</h2><p>Technical health, on-page content, local search and authority.</p>',
  category: 'SEO',
  focusKeyword: 'seo services in lahore',
  publishedAt: new Date('2026-12-05T05:00:00Z'),
  updatedAt: new Date('2026-12-06T09:30:00Z'),
  schemaJson: '',
};

const store = (input: unknown) => {
  const parsed = parseJsonLd(input);
  assert.ok(parsed.ok);
  return storeJsonLd(parsed.items);
};

test('every post gets a BlogPosting built from its own fields', () => {
  const s = buildBlogPostingSchema(post);
  assert.equal(s['@context'], 'https://schema.org');
  assert.equal(s['@type'], 'BlogPosting');
  assert.equal(s.url, 'https://www.coral.test/journal/seo-services-lahore');
  assert.deepEqual(s.mainEntityOfPage, { '@type': 'WebPage', '@id': 'https://www.coral.test/journal/seo-services-lahore' });
  assert.equal(s.headline, post.title);
  assert.equal(s.description, post.description);
  assert.deepEqual(s.image, [post.image]);
  assert.equal(s.datePublished, '2026-12-05T05:00:00.000Z');
  assert.equal(s.dateModified, '2026-12-06T09:30:00.000Z');
  assert.equal(s.articleSection, 'SEO');
  assert.equal(s.keywords, 'seo services in lahore');
  assert.equal(s.inLanguage, 'en');
  assert.equal(s.wordCount, 14); // What do our SEO services include? Technical health, on-page content, local search and authority.
  assert.deepEqual(s.author, { '@type': 'Organization', name: 'The Coral Room', url: 'https://www.coral.test' });
  const publisher = s.publisher as { name: string; logo: { url: string } };
  assert.equal(publisher.name, 'The Coral Room');
  assert.match(publisher.logo.url, /^https:\/\/.+\/images\/logo\.png$/);
});

test('it follows the post: change the title, description, cover or dates and the schema changes with them', () => {
  const before = buildBlogPostingSchema(post);
  const after = buildBlogPostingSchema({
    ...post,
    title: 'A new headline',
    metaDescription: 'A search-result description',
    image: 'https://cdn.coral.test/web/coral-room/journal/another-cover.webp',
    updatedAt: new Date('2026-12-09T00:00:00Z'),
  });
  assert.notEqual(before.headline, after.headline);
  assert.equal(after.headline, 'A new headline');
  assert.equal(after.description, 'A search-result description'); // the meta description wins, as in the page's own metadata
  assert.deepEqual(after.image, ['https://cdn.coral.test/web/coral-room/journal/another-cover.webp']);
  assert.equal(after.dateModified, '2026-12-09T00:00:00.000Z');
  assert.equal(after.datePublished, before.datePublished);
});

test('the image is always a full address, and optional fields are left out when empty', () => {
  const local = buildBlogPostingSchema({ ...post, image: '/images/journal-default-cover.webp', category: '', focusKeyword: '', contentHtml: '' });
  assert.match((local.image as string[])[0], /^https:\/\//);
  for (const key of ['articleSection', 'keywords', 'wordCount']) assert.ok(!(key in local), key);
  assert.ok(!('image' in buildBlogPostingSchema({ ...post, image: '' })));
});

test('a very long title is cut to the 110 characters search engines read', () => {
  assert.equal((buildBlogPostingSchema({ ...post, title: 'x'.repeat(300) }).headline as string).length, 110);
});

test('the page carries the automatic BlogPosting first, then the post\'s own schema', () => {
  const custom = store([
    { '@context': 'https://schema.org', '@type': 'Service', name: 'SEO Services in Lahore' },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [] },
  ]);
  const page = pageSchema({ ...post, schemaJson: custom });
  assert.equal(page.automatic, true);
  assert.deepEqual(page.items.map((i) => i['@type']), ['BlogPosting', 'Service', 'FAQPage']);
  assert.deepEqual(summarizeSchema(custom), { automatic: ['BlogPosting'], custom: ['Service', 'FAQPage'] });
});

test('a post with no custom schema still has its BlogPosting', () => {
  const page = pageSchema(post);
  assert.equal(page.automatic, true);
  assert.deepEqual(page.items.map((i) => i['@type']), ['BlogPosting']);
});

test('if the post brings its own article schema, the automatic one steps aside (no duplicate article)', () => {
  for (const type of ['BlogPosting', 'Article', 'NewsArticle', 'TechArticle']) {
    const custom = store({ '@context': 'https://schema.org', '@type': type, headline: 'Mine' });
    const page = pageSchema({ ...post, schemaJson: custom });
    assert.equal(page.automatic, false, type);
    assert.equal(page.items.length, 1, type);
    assert.deepEqual(summarizeSchema(custom).automatic, [], type);
  }
  // also when it is inside an @graph or one of several types
  assert.ok(hasArticleSchema([{ '@context': 'https://schema.org', '@graph': [{ '@type': 'Article' }] }]));
  assert.ok(hasArticleSchema([{ '@context': 'https://schema.org', '@type': ['WebPage', 'BlogPosting'] }]));
  assert.ok(!hasArticleSchema([{ '@context': 'https://schema.org', '@type': 'FAQPage' }]));
});

test('damaged stored schema never breaks the page: the BlogPosting is still there', () => {
  const page = pageSchema({ ...post, schemaJson: '{this is not json' });
  assert.deepEqual(page.items.map((i) => i['@type']), ['BlogPosting']);
});
