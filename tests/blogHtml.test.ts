import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findArticleImages,
  prepareIncomingArticle,
  renderArticleHtml,
  sanitizeArticleHtml,
  withoutEmbeddedImages,
} from '@/lib/blogHtml';
import { isSiteImageUrl } from '@/lib/siteImage';
import { publicArticleImage } from '@/lib/assets';

const OWN = 'https://cdn.coral.test/web/coral-room/journal/post-picture-1-ab12.webp';

test('which addresses count as the website\'s own', () => {
  for (const url of [
    OWN,
    '/images/journal-default-cover.webp',
    '/images/what-we-do/photo (1).webp',
    'https://coral-bucket.s3.eu-west-1.amazonaws.com/web/coral-room/journal/x.webp', // what the uploader builds with no asset host
  ]) {
    assert.equal(isSiteImageUrl(url), true, url);
  }
  for (const url of [
    '',
    'https://evil.test/x.png',
    'https://cdn.coral.test.evil.test/web/x.webp', // starts like ours, is not ours
    'https://cdn.coral.test/other/x.webp', // another path on the same host is not the asset folder
    'https://other-bucket.s3.eu-west-1.amazonaws.com/x.webp',
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    '//evil.test/x.png',
    '/images/../secret.png',
    '/uploads/x.png',
    `${OWN}"onerror="alert(1)`,
    `${OWN} extra`,
    'x'.repeat(2001),
  ]) {
    assert.equal(isSiteImageUrl(url), false, url);
  }
});

test('a picture of the website\'s own survives, rebuilt with only safe attributes', () => {
  const html = sanitizeArticleHtml(
    `<p>Before</p><img src="${OWN}" alt='A "chart" <b>of</b> leads' width="1200" height="675" class="x" style="position:fixed" onerror="alert(1)" onclick="alert(2)"><p>After</p>`
  );
  assert.equal(
    html,
    `<p>Before</p><img src="${OWN}" alt="A &quot;chart&quot; &lt;b&gt;of&lt;/b&gt; leads" width="1200" height="675" loading="lazy" decoding="async"><p>After</p>`
  );
});

test('a picture from anywhere else is dropped completely, and the text around it stays', () => {
  for (const src of ['https://evil.test/x.png', 'javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', '//evil.test/p.gif', 'relative.png', '']) {
    const html = sanitizeArticleHtml(`<p>Keep this</p><img src="${src}" alt="x"><p>and this</p>`);
    assert.equal(html, '<p>Keep this</p><p>and this</p>', src);
  }
  assert.equal(sanitizeArticleHtml('<p>a</p><img alt="no source"><p>b</p>'), '<p>a</p><p>b</p>');
});

test('sizes must be real numbers; closing img tags, svg, scripts and other tags do nothing', () => {
  assert.equal(
    sanitizeArticleHtml(`<img src="${OWN}" width="abc" height="-4"></img>`),
    `<img src="${OWN}" alt="" loading="lazy" decoding="async">`
  );
  assert.equal(sanitizeArticleHtml('<p>x</p><svg viewBox="0 0 1 1"><script>alert(1)</script><rect/></svg><p>y</p>'), '<p>x</p><p>y</p>');
  assert.equal(sanitizeArticleHtml('<iframe src="https://evil.test"></iframe><object data="x"></object><p>ok</p>'), '<p>ok</p>');
});

test('an image tag cannot smuggle markup through its attributes', () => {
  const html = sanitizeArticleHtml(`<img src="${OWN}" alt="&quot;><script>alert(1)</script>">`);
  assert.ok(!/<script/i.test(html));
  assert.ok(html.startsWith('<img ') && html.endsWith('>') && html.split('<').length === 2, html);
});

test('a leading h1 is removed and the rest keep their pictures', () => {
  const html = prepareIncomingArticle(`<h1>Same as the title</h1><h2>Intro</h2><img src="${OWN}" alt="Diagram">`);
  assert.equal(html, `<h2>Intro</h2><img src="${OWN}" alt="Diagram" loading="lazy" decoding="async">`);
});

test('findArticleImages: tags and whole drawings, in order', () => {
  const html =
    '<p>a</p><img src="https://x.test/1.png" alt="one"><p>b</p>' +
    '<svg viewBox="0 0 10 10"><g><svg><rect/></svg></g><text>nested</text></svg>' +
    '<p>c</p><IMG SRC=\'https://x.test/2.png\'><svg width="5" height="5"/><p>end</p>';
  const spots = findArticleImages(html);
  assert.deepEqual(spots.map((s) => s.kind), ['img', 'svg', 'img', 'svg']);
  assert.equal(spots[0].markup, '<img src="https://x.test/1.png" alt="one">');
  assert.ok(spots[1].markup.startsWith('<svg viewBox') && spots[1].markup.endsWith('</text></svg>'), 'the nested svg stays inside its parent');
  assert.equal(spots[2].markup, "<IMG SRC='https://x.test/2.png'>");
  assert.equal(spots[3].markup, '<svg width="5" height="5"/>');
  for (const s of spots) assert.equal(html.slice(s.start, s.end), s.markup);
});

test('findArticleImages copes with ">" inside attribute values and with cut-off input', () => {
  const tricky = '<img src="https://x.test/a.png" alt="1 > 0 and 2 < 3">';
  assert.equal(findArticleImages(`<p>${tricky}</p>`)[0].markup, tricky);
  assert.deepEqual(findArticleImages('<p>text <img src="https://x.test/a.png'), []); // never closed: left for the cleaner to remove
  const open = findArticleImages('<p>x</p><svg viewBox="0 0 1 1"><rect/>');
  assert.equal(open.length, 1);
  assert.equal(open[0].end, '<p>x</p><svg viewBox="0 0 1 1"><rect/>'.length); // an unclosed drawing runs to the end, as the cleaner treats it
  assert.deepEqual(findArticleImages('<p>no pictures here</p><imgx>'), []);
});

test('withoutEmbeddedImages judges the article, not its pictures', () => {
  const big = 'A'.repeat(500_000);
  const html = `<p>Text</p><img src="data:image/png;base64,${big}" alt="x"><svg viewBox="0 0 1 1"><path d="${big}"/></svg><p>More</p>`;
  assert.equal(withoutEmbeddedImages(html), '<p>Text</p><img><p>More</p>');
});

test('renderArticleHtml serves pictures through the given address mapper and wraps tables', () => {
  const stored = sanitizeArticleHtml(`<table><tr><td>1</td></tr></table><img src="${OWN}" alt="Chart &amp; table">`);
  const shown = renderArticleHtml(stored, (src) => src.replace('cdn.coral.test/web', 'proxy.test?u=a&b'));
  assert.ok(shown.startsWith('<div class="journal-table"><table>'));
  assert.ok(shown.includes('src="https://proxy.test?u=a&amp;b/coral-room/journal/post-picture-1-ab12.webp"'), shown);
  assert.ok(shown.includes('alt="Chart &amp; table"'));
  assert.equal(renderArticleHtml('<p>no pictures</p>'), '<p>no pictures</p>');
});

test('publicArticleImage routes protected portfolio images through /_next/image and keeps journal images direct', () => {
  assert.equal(publicArticleImage(OWN), OWN);
  const portfolioCdn = 'https://cdn.coral.test/web/images/portfolio/Rectangle%20504%20(12).webp';
  assert.equal(
    publicArticleImage(portfolioCdn),
    `/_next/image?url=${encodeURIComponent(portfolioCdn)}&w=1200&q=75`
  );
  assert.equal(
    publicArticleImage('/images/featured/elovira.webp'),
    '/_next/image?url=%2Fimages%2Ffeatured%2Felovira.webp&w=1200&q=75'
  );
});
