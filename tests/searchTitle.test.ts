import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import { TITLE_LIMIT, articleTitle, pageTitle } from '@/lib/searchTitle';

test('a short headline keeps the full journal suffix', () => {
  assert.equal(articleTitle({ title: 'SEO Services in Lahore' }), 'SEO Services in Lahore | The Coral Room Journal');
});

test('a longer headline gets the short suffix so the title fits', () => {
  const title = articleTitle({ title: 'Conversion Rate Optimisation: Find the Real Bottleneck' });
  assert.equal(title, 'Conversion Rate Optimisation: Find the Real Bottleneck | Coral Room');
  assert.ok(title.length <= TITLE_LIMIT);
});

test('a headline too long for any suffix is left alone', () => {
  const headline = 'A headline that runs on and on until there is no room left for a brand name';
  assert.equal(articleTitle({ title: headline }), headline);
});

test("an editor's own title is used unchanged", () => {
  assert.equal(
    articleTitle({ title: 'Headline', metaTitle: 'A better search title | The Coral Room' }),
    'A better search title | The Coral Room'
  );
});

test('a saved title that is too long only because of its suffix is shortened', () => {
  const headline = 'Link Building Strategy: Create Reasons to Be Cited';
  assert.equal(
    articleTitle({ title: headline, metaTitle: `${headline} | The Coral Room Journal` }),
    `${headline} | Coral Room`
  );
});

test('a saved title that only repeats the headline gets the brand added', () => {
  const headline = 'How to Outsource Digital Marketing the Right Way';
  assert.equal(articleTitle({ title: headline, metaTitle: headline }), `${headline} | Coral Room`);
});

test("a fixed page's title gets the brand only when it equals the headline", () => {
  const headline = 'The Fourth Dimension™ Framework';
  assert.equal(pageTitle('The Fourth Dimension™ Framework', headline), `${headline} | Coral Room`);
  assert.equal(pageTitle('Our framework | Coral Room', headline), 'Our framework | Coral Room');
});
