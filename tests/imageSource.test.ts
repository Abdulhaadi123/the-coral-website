import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ImageError, MAX_SENT_IMAGE_BYTES, checkSvg, readImageSource } from '@/lib/automation/imageSource';

const PNG_1PX =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const refused = (fn: () => unknown, message: RegExp) =>
  assert.throws(fn, (err: unknown) => err instanceof ImageError && message.test(err.message), String(message));

test('a link, a data: address, SVG markup and bare base64 are each recognised', () => {
  assert.deepEqual(readImageSource('  https://images.example.com/a.png  '), { kind: 'link', link: 'https://images.example.com/a.png' });
  assert.equal(readImageSource('http://example.com/a.png').kind, 'link'); // refused later, with its own explanation

  const svg = '<svg viewBox="0 0 10 10"><rect width="5" height="5"/></svg>';
  assert.deepEqual(readImageSource(svg), { kind: 'svg', svg });
  assert.equal(readImageSource(`<?xml version="1.0"?>\n<!-- made by hand -->\n${svg}`).kind, 'svg');

  const viaData = readImageSource(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`);
  assert.deepEqual(viaData, { kind: 'svg', svg });
  assert.deepEqual(readImageSource(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`), { kind: 'svg', svg });

  const bytes = readImageSource(`data:image/png;base64,${PNG_1PX}`);
  assert.equal(bytes.kind, 'bytes');
  assert.equal(readImageSource(PNG_1PX).kind, 'bytes');
  assert.equal(readImageSource(PNG_1PX.replace(/(.{40})/g, '$1\n')).kind, 'bytes'); // wrapped lines are fine
});

test('anything else is explained, so the sender knows what to send', () => {
  refused(() => readImageSource(''), /empty/);
  refused(() => readImageSource('   '), /empty/);
  refused(() => readImageSource('hello, this is not a picture'), /must be a link/);
  refused(() => readImageSource('data:text/html;base64,PGgxPmhpPC9oMT4='), /must hold an image/);
  refused(() => readImageSource('data:image/png;utf8,rawbytes'), /base64 encoded/);
  refused(() => readImageSource('data:image/png;base64,@@@not base64@@@'), /not valid base64/);
  refused(() => readImageSource('data:broken'), /not a valid data: address/);
});

test('a picture sent inside the request is limited in size, before anything is allocated', () => {
  const tooBig = 'A'.repeat(Math.ceil(((MAX_SENT_IMAGE_BYTES + 10) * 4) / 3));
  refused(() => readImageSource(tooBig), /larger than 6 MB/);
  refused(() => readImageSource(`data:image/jpeg;base64,${tooBig}`), /larger than 6 MB/);
});

test('SVG that is safe is accepted; what a standalone file needs is added; hand-written text is made valid XML', () => {
  const plain = checkSvg('<svg viewBox="0 0 10 10"><rect width="5" height="5"/></svg>');
  assert.match(plain, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox/);

  const already = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>';
  assert.equal(checkSvg(already), already);

  const withLink = checkSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><defs><g id="a"/></defs><use xlink:href="#a"/></svg>');
  assert.match(withLink, /xmlns:xlink="http:\/\/www\.w3\.org\/1999\/xlink"/);

  const text = checkSvg('<svg viewBox="0 0 10 10"><text>SEO &amp; Q&A &mdash; Lahore&nbsp;2026 &#169; &#x41;</text></svg>');
  assert.ok(text.includes('SEO &amp; Q&amp;A &#8212; Lahore&#160;2026 &#169; &#x41;'), text);

  const doctype = checkSvg('<?xml version="1.0"?><!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd"><svg viewBox="0 0 1 1"/>');
  assert.ok(!/doctype/i.test(doctype), 'a plain DOCTYPE line is dropped');
  assert.equal(checkSvg(checkSvg('<svg viewBox="0 0 1 1"><text>a & b &mdash; c</text></svg>')), checkSvg('<svg viewBox="0 0 1 1"><text>a & b &mdash; c</text></svg>'), 'checking twice changes nothing more');

  assert.equal(checkSvg('<svg viewBox="0 0 10 10"><text>stay online = more leads</text></svg>').includes('online = more'), true);
  checkSvg('<svg viewBox="0 0 9 9"><image href="data:image/png;base64,iVBORw0KGgo="/><rect fill="url(#g)" width="1" height="1"/><style>.a{fill:url(\'#g\')}</style></svg>');
});

test('SVG that could reach outside itself, or run anything, is refused with the reason', () => {
  const cases: [string, RegExp][] = [
    ['<svg viewBox="0 0 1 1"><image href="https://evil.test/x.png"/></svg>', /links to another file or web address/],
    ['<svg viewBox="0 0 1 1"><image xlink:href="http://evil.test/x.png"/></svg>', /links to another file or web address/],
    ['<svg viewBox="0 0 1 1"><image href="file:///etc/passwd"/></svg>', /links to another file or web address/],
    ['<svg viewBox="0 0 1 1"><image href="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="/></svg>', /links to another file or web address/],
    ['<svg viewBox="0 0 1 1"><a href="https://evil.test"><rect/></a></svg>', /links to another file or web address/],
    ['<svg viewBox="0 0 1 1"><rect style="fill:url(https://evil.test/a)"/></svg>', /outside itself/],
    ['<svg viewBox="0 0 1 1"><rect fill="url(\'http://evil.test/a\')"/></svg>', /outside itself/],
    ['<svg viewBox="0 0 1 1"><style>@import url(https://evil.test/a.css);</style></svg>', /@import/],
    ['<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY a "aaaa"><!ENTITY b "&a;&a;">]><svg viewBox="0 0 1 1"><text>&b;</text></svg>', /DOCTYPE with declarations/],
    ['<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg viewBox="0 0 1 1"><text>&x;</text></svg>', /DOCTYPE with declarations/],
    ['<svg viewBox="0 0 1 1"><script>alert(1)</script></svg>', /<script>/],
    ['<svg viewBox="0 0 1 1" onload="alert(1)"/>', /event handlers/],
    ['<svg viewBox="0 0 1 1"><rect onclick=\'alert(1)\'/></svg>', /event handlers/],
    ['<svg viewBox="0 0 1 1"><foreignObject><div>x</div></foreignObject></svg>', /foreignObject/],
    ['<svg viewBox="0 0 1 1"><iframe src="x"/></svg>', /embedded content/],
    ['<svg viewBox="0 0 1 1"><text>&unknownthing;</text></svg>', /&unknownthing;/],
    ['<div>not svg</div>', /no <svg> element/],
    [`<svg viewBox="0 0 1 1">${'a'.repeat(1_000_001)}</svg>`, /larger than/],
  ];
  for (const [svg, message] of cases) refused(() => checkSvg(svg), message);
});
