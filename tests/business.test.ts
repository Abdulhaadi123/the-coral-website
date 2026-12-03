import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BUSINESS_SCHEMA, OFFICES } from '@/lib/business';
import { serializeJsonLd } from '@/lib/jsonLd';

/** The schema as it was supplied for the homepage (the SEO audit's "business schema" item). */
const SUPPLIED = `{
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  "name": "The Coral Room",
  "url": "https://www.thecoralroom.co/",
  "telephone": "+92 311 4550300",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "40-Broadway Commercial, Park View City",
    "addressLocality": "Lahore",
    "postalCode": "54000",
    "addressCountry": "PK"
  },
  "hasMap": "https://maps.google.com/maps?cid=9430129184290466577",
  "areaServed": [
    "Pakistan",
    "United States",
    "United Kingdom",
    "Australia",
    "Canada"
  ],
  "department": [
    {
      "@type": "ProfessionalService",
      "name": "The Coral Room (USA)",
      "telephone": "+1 817 254 4144",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": "412 E Washington Ave, Unit #1158",
        "addressRegion": "NJ",
        "postalCode": "07882",
        "addressCountry": "US"
      }
    }
  ],
  "sameAs": [
    "https://www.facebook.com/people/The-Coral-Room/61574508644297/",
    "https://www.instagram.com/thecoral_room",
    "https://www.linkedin.com/company/coral-room/",
    "https://www.youtube.com/@TheCoralRoom"
  ]
}`;

/** The footer line from the same audit item, exactly as written there. */
const FOOTER_LINE =
  'Pakistan: 40-Broadway Commercial, Park View City, Lahore 54000 · 0311 4550300 | USA: 412 E Washington Ave, Unit #1158, New Jersey 07882 · +1 817 254 4144';

const digits = (value: string) => value.replace(/\D/g, '');

test('the homepage schema is the supplied schema, word for word', () => {
  // Only the site's own address follows NEXT_PUBLIC_SITE_URL (the tests run on www.coral.test).
  const origin = 'https://www.thecoralroom.co/';
  assert.equal(SUPPLIED.split(origin).length - 1, 1, 'the supplied schema names the site once');
  const expected = JSON.parse(SUPPLIED.replace(origin, 'https://www.coral.test/'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(BUSINESS_SCHEMA)), expected);
});

test('the footer prints both offices exactly as the audit wrote them', () => {
  const line = OFFICES.map((office) => `${office.label}: ${office.address} · ${office.phone}`).join(' | ');
  assert.equal(line, FOOTER_LINE);
});

test('what the footer prints and what the schema says is the same address and phone', () => {
  const schema = JSON.parse(JSON.stringify(BUSINESS_SCHEMA));
  const sites = [
    { office: OFFICES[0], node: schema },
    { office: OFFICES[1], node: schema.department[0] },
  ];
  for (const { office, node } of sites) {
    const street: string = node.address.streetAddress;
    assert.ok(office.address.includes(street), `${office.label}: the printed address contains "${street}"`);
    assert.ok(office.address.includes(node.address.postalCode), `${office.label}: the printed address has the postcode`);
    // The printed number may drop the country code (0311 …); the tel: link and the schema carry it.
    const national = digits(office.phone).replace(/^0/, '');
    assert.ok(digits(office.tel).endsWith(national), `${office.label}: tel link matches the printed number`);
    assert.equal(digits(node.telephone), digits(office.tel), `${office.label}: schema telephone matches the tel link`);
  }
  assert.ok(OFFICES[0].address.includes(schema.address.addressLocality));
});

test('the schema is safe to place in a script tag and reads back unchanged', () => {
  const html = serializeJsonLd(BUSINESS_SCHEMA);
  assert.ok(!html.includes('<'), 'no raw "<" that could end the script element');
  assert.deepStrictEqual(JSON.parse(html), JSON.parse(JSON.stringify(BUSINESS_SCHEMA)));
});
