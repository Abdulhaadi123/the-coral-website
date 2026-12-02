import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatJsonLd, parseJsonLd, readJsonLd, schemaTypes, serializeJsonLd, storeJsonLd } from '@/lib/jsonLd';

// The two blocks exactly as they appear under "Schema markup (JSON-LD)" in the SEO brief
// (Day 01 - SEO Services in Lahore): <script> tags included, as people paste them.
const BRIEF_SCHEMA = `<script type="application/ld+json">
{
"@context": "https://schema.org",
"@type": "Service",
"name": "SEO Services in Lahore",
"serviceType": "Search Engine Optimisation",
"description": "Technical, on-page, local and AI search SEO services for businesses in Lahore and across Pakistan.",
"provider": {
"@type": "ProfessionalService",
"name": "The Coral Room",
"url": "https://www.thecoralroom.co",
"address": { "@type": "PostalAddress", "streetAddress": "40-Broadway Commercial, Park View", "addressLocality": "Lahore", "addressCountry": "PK" },
"foundingDate": "2018"
},
"areaServed": [ { "@type": "City", "name": "Lahore" }, { "@type": "Country", "name": "Pakistan" } ],
"url": "https://www.thecoralroom.co/seo-services-lahore"
}
</script>

<script type="application/ld+json">
{
"@context": "https://schema.org",
"@type": "FAQPage",
"mainEntity": [
{ "@type": "Question", "name": "How much do SEO services cost in Lahore?", "acceptedAnswer": { "@type": "Answer", "text": "Our SEO pricing is custom. It depends on your website's current condition, how competitive your keywords are, and how many pages and locations you want to rank." } },
{ "@type": "Question", "name": "Can you guarantee a #1 ranking on Google?", "acceptedAnswer": { "@type": "Answer", "text": "No, and no honest SEO agency can." } }
]
}
</script>`;

test('the SEO brief\'s two <script> blocks are accepted as they were pasted', () => {
  const result = parseJsonLd(BRIEF_SCHEMA);
  assert.ok(result.ok);
  assert.deepEqual(schemaTypes(result.items), ['Service', 'FAQPage']);
  assert.equal(result.items.length, 2);
});

test('an object, a list, JSON text and a fenced block all work', () => {
  const object = { '@context': 'https://schema.org', '@type': 'FAQPage' };
  for (const input of [object, [object], JSON.stringify(object), '```json\n' + JSON.stringify(object) + '\n```']) {
    const result = parseJsonLd(input);
    assert.ok(result.ok, JSON.stringify(input));
    assert.equal(result.items.length, 1);
  }
});

test('nothing at all is fine and means "no custom schema"', () => {
  for (const input of [undefined, null, '', '   ']) {
    const result = parseJsonLd(input);
    assert.ok(result.ok);
    assert.deepEqual(result.items, []);
  }
});

test('text pasted from a document editor is repaired: curly quotes, non-breaking spaces, trailing commas', () => {
  const pasted = '{ “@context”: “https://schema.org”, “@type”: “Service”, “name”: “SEO Services in Lahore”,}';
  const result = parseJsonLd(pasted);
  assert.ok(result.ok, JSON.stringify(result));
  assert.equal(result.items[0].name, 'SEO Services in Lahore');
});

test('valid JSON is never altered by the repair (curly quotes inside a value survive)', () => {
  const result = parseJsonLd('{"@context":"https://schema.org","@type":"Service","name":"Pakistan’s “best”"}');
  assert.ok(result.ok);
  assert.equal(result.items[0].name, 'Pakistan’s “best”');
});

test('broken JSON says why, and which block when there are several', () => {
  const single = parseJsonLd('{"@context": "https://schema.org", "@type": }');
  assert.equal(single.ok, false);
  assert.match((single as { error: string }).error, /^Structured data is not valid JSON \(.+\)\.$/);

  const second = parseJsonLd(
    '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Service"}</script>' +
      '<script type="application/ld+json">{"@context": nope}</script>'
  );
  assert.equal(second.ok, false);
  assert.match((second as { error: string }).error, /^Schema block 2 is not valid JSON/);
});

test('only schema.org objects are accepted', () => {
  const cases: [unknown, RegExp][] = [
    [{ '@type': 'Service' }, /@context/],
    [{ '@context': 'https://evil.test', '@type': 'Service' }, /@context/],
    [{ '@context': 'https://schema.org' }, /@type/],
    [['text'], /JSON object/],
    [42, /JSON object/],
  ];
  for (const [input, message] of cases) {
    const result = parseJsonLd(input);
    assert.equal(result.ok, false, JSON.stringify(input));
    assert.match((result as { error: string }).error, message);
  }
  assert.ok(parseJsonLd({ '@context': 'http://www.schema.org/', '@type': ['Service', 'Thing'] }).ok);
  assert.ok(parseJsonLd({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Service' }] }).ok);
});

test('limits: at most 10 items and 50,000 characters', () => {
  const item = { '@context': 'https://schema.org', '@type': 'Thing' };
  assert.equal(parseJsonLd(Array.from({ length: 11 }, () => item)).ok, false);
  assert.ok(parseJsonLd(Array.from({ length: 10 }, () => item)).ok);
  const big = parseJsonLd({ ...item, description: 'x'.repeat(50_001) });
  assert.equal(big.ok, false);
  assert.match((big as { error: string }).error, /too large/);
});

test('schemaTypes looks inside @graph and type lists, without repeats', () => {
  const result = parseJsonLd([
    { '@context': 'https://schema.org', '@graph': [{ '@type': 'Service' }, { '@type': ['FAQPage', 'WebPage'] }] },
    { '@context': 'https://schema.org', '@type': 'Service' },
  ]);
  assert.ok(result.ok);
  assert.deepEqual(schemaTypes(result.items), ['Service', 'FAQPage', 'WebPage']);
});

test('what is stored comes back, pretty-printed for the admin; damage yields nothing instead of breaking the page', () => {
  const parsed = parseJsonLd(BRIEF_SCHEMA);
  assert.ok(parsed.ok);
  const stored = storeJsonLd(parsed.items);
  assert.equal(readJsonLd(stored).length, 2);
  assert.match(formatJsonLd(stored), /^\[\n {2}\{/);
  assert.equal(storeJsonLd([]), '');
  assert.deepEqual(readJsonLd('{not json'), []);
  assert.equal(formatJsonLd(''), '');
});

test('serialised schema can never close its own <script> element', () => {
  const out = serializeJsonLd({ '@type': 'Thing', name: '</script><script>alert(1)</script> &    ' });
  assert.ok(!out.includes('<'));
  assert.ok(!out.includes('>'));
  assert.ok(!out.includes(' ') && !out.includes(' '));
  assert.equal((JSON.parse(out) as { name: string }).name, '</script><script>alert(1)</script> &    ');
});
