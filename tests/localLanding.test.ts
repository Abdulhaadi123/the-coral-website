import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { TITLE_LIMIT } from '../src/lib/searchTitle';

const root = join(__dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

const PAGES = ['/web-development-company-lahore', '/digital-marketing-agency-lahore'];

/** The entries of SEO_ROUTES for the two pages (read as text so the test needs no database). */
function seoEntry(path: string) {
  const source = read('src/lib/seo.ts');
  const match = new RegExp(`path: '${path}',\\s*label: '([^']+)',\\s*title: '([^']+)',\\s*description:\\s*'([^']+)'`).exec(source);
  assert.ok(match, `${path} is missing from SEO_ROUTES`);
  return { label: match[1], title: match[2], description: match[3] };
}

test('both Lahore pages are registered for SEO, the sitemap and llms.txt', () => {
  for (const path of PAGES) {
    const { title, description } = seoEntry(path);
    assert.ok(title.length <= TITLE_LIMIT, `${path}: title is ${title.length} characters`);
    assert.ok(description.length >= 110 && description.length <= 160, `${path}: description is ${description.length} characters`);
  }
});

test('every image the landing pages use exists in public/', () => {
  const files = [
    ...readdirSync(join(root, 'src/components/local-landing')).filter((f) => f.endsWith('.tsx')).map((f) => `src/components/local-landing/${f}`),
    'src/app/web-development-company-lahore/page.tsx',
    'src/app/digital-marketing-agency-lahore/page.tsx',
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

test('internal links on the landing pages point at real routes or journal posts', () => {
  const known = new Set(['/book-a-call', '/portfolio', '/design', '/development', '/paid-advertising', '/fourth-dimension-framework']);
  for (const file of ['src/app/web-development-company-lahore/page.tsx', 'src/app/digital-marketing-agency-lahore/page.tsx', 'src/components/local-landing/sections.tsx']) {
    for (const [, href] of Array.from(read(file).matchAll(/href[=:]\s*["']\/([^"']*)["']/g))) {
      const path = `/${href}`;
      assert.ok(known.has(path) || /^\/journal\/[a-z0-9-]+$/.test(path), `${file}: unexpected link ${path}`);
    }
  }
});

test('the placeholder copy from the design is not published', () => {
  for (const file of ['src/app/web-development-company-lahore/page.tsx', 'src/app/digital-marketing-agency-lahore/page.tsx']) {
    assert.ok(!/\(Experience\.+\)/.test(read(file)), `${file} contains the "(Experience........)" placeholder`);
  }
});
