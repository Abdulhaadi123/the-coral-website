import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ARTICLE_IMAGES, importArticleImages, type ImportOne } from '@/lib/automation/articleImages';
import { ImageError } from '@/lib/automation/imageSource';
import { prepareIncomingArticle } from '@/lib/blogHtml';

const OWN = 'https://cdn.coral.test/web/coral-room/journal/existing-ab12.webp';

/** Stands in for downloading, drawing and storing: records what it was asked and "stores" at a predictable address. */
function fake(options: { fail?: (input: string, n: number) => Error | undefined; warn?: string[] } = {}) {
  const calls: { input: string; name: string }[] = [];
  const importOne: ImportOne = async (input, { name }) => {
    calls.push({ input, name });
    const error = options.fail?.(input, calls.length);
    if (error) throw error;
    return { url: `https://cdn.coral.test/web/coral-room/journal/${name}-x1.webp`, width: 1600, height: 900, warnings: options.warn ?? [] };
  };
  return { importOne, calls };
}

test('links, data: addresses and drawings all become the website\'s own pictures, in place', async () => {
  const { importOne, calls } = fake();
  const warnings: string[] = [];
  const html =
    '<p>Intro</p><img src="https://images.example.com/chart.png" alt="Leads by month">' +
    '<p>Middle</p><img alt=\'Logo "Coral"\' src="data:image/png;base64,AAAA">' +
    '<p>End</p><svg viewBox="0 0 1200 675" aria-label="How the funnel works"><rect width="1200" height="675"/></svg><p>Fin</p>';

  const out = await importArticleImages(html, 'my-post', warnings, importOne);

  assert.equal(
    out,
    '<p>Intro</p><img src="https://cdn.coral.test/web/coral-room/journal/my-post-picture-1-x1.webp" alt="Leads by month" width="1600" height="900">' +
      '<p>Middle</p><img src="https://cdn.coral.test/web/coral-room/journal/my-post-picture-2-x1.webp" alt="Logo &quot;Coral&quot;" width="1600" height="900">' +
      '<p>End</p><img src="https://cdn.coral.test/web/coral-room/journal/my-post-picture-3-x1.webp" alt="How the funnel works" width="1600" height="900"><p>Fin</p>'
  );
  assert.deepEqual(calls.map((c) => c.name), ['my-post-picture-1', 'my-post-picture-2', 'my-post-picture-3']);
  assert.equal(calls[0].input, 'https://images.example.com/chart.png');
  assert.equal(calls[1].input, 'data:image/png;base64,AAAA');
  assert.ok(calls[2].input.startsWith('<svg viewBox'));
  assert.deepEqual(warnings, []);
});

test('the result passes the cleaner with every picture intact (the cleaner is what finally decides)', async () => {
  const { importOne } = fake();
  const out = await importArticleImages('<h2>Intro</h2><p>Text</p><img src="https://images.example.com/a.png" alt="A">', 'post', [], importOne);
  const clean = prepareIncomingArticle(out);
  assert.match(clean, /^<h2>Intro<\/h2><p>Text<\/p><img src="https:\/\/cdn\.coral\.test\/web\/coral-room\/journal\/post-picture-1-x1\.webp" alt="A" width="1600" height="900" loading="lazy" decoding="async">$/);
  // and had the swap not happened, the same picture would simply be gone
  assert.equal(prepareIncomingArticle('<h2>Intro</h2><img src="https://images.example.com/a.png" alt="A">'), '<h2>Intro</h2>');
});

test('a picture that already lives on the website is left alone and costs nothing', async () => {
  const { importOne, calls } = fake();
  const html = `<p>x</p><img src="${OWN}" alt="Kept"><img src="/images/journal-default-cover.webp" alt="">`;
  assert.equal(await importArticleImages(html, 'p', [], importOne), html);
  assert.equal(calls.length, 0);
});

test('the same picture used twice is fetched and stored once', async () => {
  const { importOne, calls } = fake();
  const out = await importArticleImages(
    '<img src="https://images.example.com/a.png" alt="one"><p>x</p><img src="https://images.example.com/a.png" alt="again">',
    'p',
    [],
    importOne
  );
  assert.equal(calls.length, 1);
  assert.equal(out.split('journal/p-picture-1-x1.webp').length - 1, 2, 'both uses point at the one stored file');
  assert.ok(!out.includes('p-picture-2'), 'there is no second file');
  assert.ok(out.includes('alt="one"') && out.includes('alt="again"'), 'each use keeps its own description');
});

test('a missing description is flagged, and a picture\'s own notes are attributed to it', async () => {
  const { importOne } = fake({ warn: ['The picture is animated; only its first picture is used.'] });
  const warnings: string[] = [];
  await importArticleImages(
    '<img src="https://images.example.com/a.png"><svg viewBox="0 0 10 10"><rect/></svg>',
    'p',
    warnings,
    importOne
  );
  assert.ok(warnings.some((w) => /Picture 1 has no alt text/.test(w)), warnings.join(' | '));
  assert.ok(warnings.some((w) => /Picture 2 has no description.+aria-label/.test(w)), warnings.join(' | '));
  assert.ok(warnings.some((w) => /^Picture 1: The picture is animated/.test(w)));
});

test('a drawing is described by its aria-label, or else by its <title>', async () => {
  const { importOne } = fake();
  const out = await importArticleImages(
    '<svg viewBox="0 0 1 1" aria-label="From label"><title>Ignored</title></svg><svg viewBox="0 0 1 1"><title>From &lt;title&gt;</title><rect/></svg>',
    'p',
    [],
    importOne
  );
  assert.ok(out.includes('alt="From label"'), out);
  assert.ok(out.includes('alt="From &lt;title&gt;"'), out); // read as "From <title>", escaped exactly once
  assert.ok(!out.includes('&amp;lt;'), 'never escaped twice');
});

test('a picture that cannot be used stops everything and names which one and why', async () => {
  const { importOne } = fake({ fail: (_input, n) => (n === 2 ? new ImageError('The image link answered with error 403.') : undefined) });
  await assert.rejects(
    importArticleImages('<img src="https://a.example.com/1.png" alt="1"><img src="https://a.example.com/2.png" alt="2">', 'p', [], importOne),
    (err: unknown) => err instanceof ImageError && err.message === 'Picture 2: The image link answered with error 403.'
  );
  // an unexpected failure is a bug, not the sender's problem: it is not disguised
  const broken: ImportOne = async () => { throw new TypeError('bug'); };
  await assert.rejects(importArticleImages('<img src="https://a.example.com/1.png" alt="1">', 'p', [], broken), TypeError);
  await assert.rejects(importArticleImages('<p>x</p><img alt="no source">', 'p', [], fake().importOne), /Picture 1: the <img> has no src/);
});

test(`an article may carry up to ${MAX_ARTICLE_IMAGES} pictures sent this way, and no more`, async () => {
  const many = (n: number) => Array.from({ length: n }, (_, i) => `<img src="https://a.example.com/${i}.png" alt="${i}">`).join('');
  const ok = fake();
  await importArticleImages(many(MAX_ARTICLE_IMAGES), 'p', [], ok.importOne);
  assert.equal(ok.calls.length, MAX_ARTICLE_IMAGES);
  const tooMany = fake();
  await assert.rejects(
    importArticleImages(many(MAX_ARTICLE_IMAGES + 1), 'p', [], tooMany.importOne),
    (err: unknown) => err instanceof ImageError && /at most 12 pictures.+has 13/.test(err.message)
  );
  assert.equal(tooMany.calls.length, 0, 'nothing is fetched for an article that is refused');
});

test('an article without pictures is returned untouched', async () => {
  const { importOne, calls } = fake();
  const html = '<h2>Title</h2><p>Just words, and a <a href="https://example.com">link</a>.</p>';
  assert.equal(await importArticleImages(html, 'p', [], importOne), html);
  assert.equal(calls.length, 0);
});
