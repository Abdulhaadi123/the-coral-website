/*
 * The business's contact details, in one place.
 *
 * Two things print them:
 *   - the footer of every public page (text for visitors, for Google and for AI engines);
 *   - the ProfessionalService structured data (JSON-LD) on the homepage.
 * Both read from here, so the address a visitor reads and the address a search engine is told
 * cannot disagree.
 *
 * The wording is the one on the Google Business Profile. Google matches the site to the profile
 * by address and phone, so if either changes there, change it here as well.
 */
import type { JsonLdObject } from '@/lib/jsonLd';
import { SITE_NAME, SITE_URL } from '@/lib/site';

export interface Office {
  /** Short name in front of the address: "Pakistan", "USA". */
  label: string;
  /** The address as it is printed in the footer. */
  address: string;
  /** The phone number as it is printed. */
  phone: string;
  /** The same number for a tel: link: digits with the country code. */
  tel: string;
}

export const OFFICES: Office[] = [
  {
    label: 'Pakistan',
    address: '40-Broadway Commercial, Park View City, Lahore 54000',
    phone: '0311 4550300',
    tel: '+923114550300',
  },
  {
    label: 'USA',
    address: '412 E Washington Ave, Unit #1158, New Jersey 07882',
    phone: '+1 817 254 4144',
    tel: '+18172544144',
  },
];

/**
 * The business as structured data: the Lahore office is the business itself, the USA office is a
 * department of it. Put on the homepage (see src/app/page.tsx).
 */
export const BUSINESS_SCHEMA: JsonLdObject = {
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  telephone: '+92 311 4550300',
  address: {
    '@type': 'PostalAddress',
    streetAddress: '40-Broadway Commercial, Park View City',
    addressLocality: 'Lahore',
    postalCode: '54000',
    addressCountry: 'PK',
  },
  hasMap: 'https://maps.google.com/maps?cid=9430129184290466577',
  areaServed: ['Pakistan', 'United States', 'United Kingdom', 'Australia', 'Canada'],
  department: [
    {
      '@type': 'ProfessionalService',
      name: `${SITE_NAME} (USA)`,
      telephone: '+1 817 254 4144',
      address: {
        '@type': 'PostalAddress',
        streetAddress: '412 E Washington Ave, Unit #1158',
        addressRegion: 'NJ',
        postalCode: '07882',
        addressCountry: 'US',
      },
    },
  ],
  sameAs: [
    'https://www.facebook.com/people/The-Coral-Room/61574508644297/',
    'https://www.instagram.com/thecoral_room',
    'https://www.linkedin.com/company/coral-room/',
    'https://www.youtube.com/@TheCoralRoom',
  ],
};
