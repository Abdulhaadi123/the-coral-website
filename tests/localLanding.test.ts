import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { BUILT_IN_REVIEWS, isWideLogo, reviewsFromRows, toReview } from '../src/components/local-landing/reviewData';
import { TITLE_LIMIT } from '../src/lib/searchTitle';
import type { TestimonialRow } from '../src/lib/publicData';

const root = join(__dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

const PAGES = [
  '/web-development-company-lahore',
  '/digital-marketing-agency-lahore',
  '/social-media-marketing-lahore',
  '/branding-agency-lahore',
  '/packaging-design-lahore',
];

const PAGE_FILES = PAGES.map((p) => `src/app${p}/page.tsx`);

/** The entries of SEO_ROUTES for the two pages (read as text so the test needs no database). */
function seoEntry(path: string) {
  const source = read('src/lib/seo.ts');
  const match = new RegExp(`path: '${path}',\\s*label: '([^']+)',\\s*title: '([^']+)',\\s*description:\\s*'([^']+)'`).exec(source);
  assert.ok(match, `${path} is missing from SEO_ROUTES`);
  return { label: match[1], title: match[2], description: match[3] };
}

test('all five Lahore pages are registered for SEO, the sitemap and llms.txt', () => {
  for (const path of PAGES) {
    const { title, description } = seoEntry(path);
    assert.ok(title.length <= TITLE_LIMIT, `${path}: title is ${title.length} characters`);
    assert.ok(description.length >= 110 && description.length <= 160, `${path}: description is ${description.length} characters`);
  }
});

test('every image the landing pages use exists in public/', () => {
  const files = [
    ...readdirSync(join(root, 'src/components/local-landing')).filter((f) => f.endsWith('.tsx')).map((f) => `src/components/local-landing/${f}`),
    ...PAGE_FILES,
  ];
  const names = new Set<string>();
  for (const file of files) {
    for (const [, name] of Array.from(read(file).matchAll(/['"]([a-z0-9-]+\.(?:svg|webp))['"]/g))) names.add(name);
  }
  assert.ok(names.size > 25, 'expected to find the image names');
  for (const name of Array.from(names)) {
    assert.ok(existsSync(join(root, 'public/images/local-landing', name)), `public/images/local-landing/${name} is missing`);
  }
});

test('internal links on the landing pages point at real routes, portfolio items, or journal posts', () => {
  const known = new Set([
    '/book-a-call',
    '/portfolio',
    '/design',
    '/development',
    '/marketing',
    '/paid-advertising',
    '/fourth-dimension-framework',
    ...PAGES,
  ]);
  for (const file of [...PAGE_FILES, 'src/components/local-landing/sections.tsx']) {
    for (const [, href] of Array.from(read(file).matchAll(/href[=:]\s*["']\/([^"']*)["']/g))) {
      const path = `/${href}`;
      assert.ok(
        known.has(path) || /^\/journal\/[a-z0-9-]+$/.test(path) || /^\/portfolio\/[a-z0-9-]+$/.test(path),
        `${file}: unexpected link ${path}`
      );
    }
  }
});

test('the placeholder copy from the design is not published', () => {
  for (const file of PAGE_FILES) {
    const body = read(file);
    assert.ok(!/\(Experience\.+\)/.test(body), `${file} contains the "(Experience........)" placeholder`);
    assert.ok(!/\[YOUR EXPERIENCE HERE/i.test(body), `${file} contains the "[YOUR EXPERIENCE HERE]" placeholder`);
  }
});

test('Lahore pages appear in the footer only — not in the header menu or homepage body', () => {
  const footer = read('src/components/FooterSection.tsx');
  const header = read('src/components/Header.tsx');
  const home = read('src/app/page.tsx');
  for (const path of PAGES) {
    assert.ok(footer.includes(path), `${path} missing from FooterSection.tsx`);
    assert.ok(!header.includes(path), `${path} must not appear in Header.tsx`);
    assert.ok(!home.includes(path), `${path} must not appear in src/app/page.tsx`);
  }
});

test('all Lahore pages carry WhatsApp, phone, Book a Call, and GA4 tracking is wired', () => {
  const sections = read('src/components/local-landing/sections.tsx');
  assert.ok(sections.includes('https://wa.me/923114550300'));
  assert.ok(sections.includes('tel:+923114550300'));
  assert.ok(sections.includes('0311 4550300'));
  assert.ok(sections.includes('/book-a-call'));
  const tags = read('src/components/TrackingTags.tsx');
  assert.ok(tags.includes('book_a_call_click') && tags.includes('whatsapp_click') && tags.includes('phone_click'));
  const book = read('src/app/book-a-call/page.tsx');
  assert.ok(book.includes('book_a_call_submit'));
});

const row = (over: Partial<TestimonialRow> = {}): TestimonialRow => ({
  quote: 'Great team.',
  name: 'Ada Lovelace',
  role: 'CTO, Analytical Engines',
  avatar: null,
  logo: null,
  logoWidth: 0,
  logoHeight: 0,
  rating: 5,
  ...over,
});

test('the reviews on the marketing page come from the admin panel, not from the page file', () => {
  const page = read('src/app/digital-marketing-agency-lahore/page.tsx');
  assert.ok(page.includes('getTestimonials()') && page.includes('reviewsFromRows('), 'the page must read the featured testimonials');
  assert.ok(!/quote:/.test(page), 'the page must not carry review text of its own');
  // Saving a testimonial in the admin panel must refresh this page as well as the homepage.
  for (const file of ['src/app/api/admin/testimonials/route.ts', 'src/app/api/admin/testimonials/[id]/route.ts']) {
    const source = read(file);
    const saves = source.match(/revalidatePath\('\/'\)/g)?.length ?? 0;
    const lahore = source.match(/revalidatePath\('\/digital-marketing-agency-lahore'\)/g)?.length ?? 0;
    assert.ok(saves > 0 && lahore === saves, `${file}: every homepage revalidation needs the matching marketing-page one`);
  }
});

test('a saved testimonial becomes a review the same way the homepage reads it', () => {
  assert.deepEqual(toReview(row()), { quote: 'Great team.', name: 'Ada Lovelace', role: 'CTO, Analytical Engines', avatar: null, rating: 5, logo: null });
  const withLogo = toReview(row({ avatar: 'https://cdn.test/a.webp', logo: 'https://cdn.test/l.webp', logoWidth: 100, logoHeight: 36, rating: 4 }));
  assert.equal(withLogo.avatar, 'https://cdn.test/a.webp');
  assert.deepEqual(withLogo.logo, { src: 'https://cdn.test/l.webp', alt: 'Ada Lovelace', width: 100, height: 36 });
  assert.equal(withLogo.rating, 4);
  // A logo saved without a size falls back to the homepage's 80x32.
  assert.deepEqual(toReview(row({ logo: '/l.webp' })).logo, { src: '/l.webp', alt: 'Ada Lovelace', width: 80, height: 32 });
  // Ratings stay within the five stars the slider draws.
  assert.equal(toReview(row({ rating: 9 })).rating, 5);
  assert.equal(toReview(row({ rating: -2 })).rating, 0);
});

test('the admin order is kept, and the built-in set shows only when there are no featured testimonials', () => {
  const rows = [row({ name: 'Second' }), row({ name: 'First' })];
  assert.deepEqual(reviewsFromRows(rows).map((r) => r.name), ['Second', 'First']);
  assert.equal(reviewsFromRows([]), BUILT_IN_REVIEWS);
  // The built-in set must stay the homepage's, so the two pages never show different fallbacks.
  const homepage = read('src/components/ClientTestimonialsSection.tsx');
  const names = Array.from(homepage.matchAll(/^\s+name: '([^']+)',$/gm)).map((m) => m[1]);
  assert.ok(names.length >= 6, 'expected the homepage built-in names');
  assert.deepEqual(BUILT_IN_REVIEWS.map((r) => r.name), names);
});

test('square logos and wide wordmarks get their own slot', () => {
  assert.equal(isWideLogo({ width: 48, height: 48 }), false);
  assert.equal(isWideLogo({ width: 80, height: 32 }), true);
  assert.equal(isWideLogo({ width: 100, height: 36 }), true);
});
