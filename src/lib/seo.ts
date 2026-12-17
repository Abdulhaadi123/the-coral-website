import type { Metadata } from 'next';
import { unstable_cache } from 'next/cache';
import prisma from '@/lib/db';
import { CACHE_TAGS, PUBLIC_DATA_REVALIDATE_SECONDS } from '@/lib/publicData';
import { SITE_NAME, SITE_URL } from '@/lib/site';

export interface PageSeoData {
  title: string;
  description: string;
}

/** Falls back to this when a route has no PageSeo row yet (e.g. before seeding). */
export const DEFAULT_SEO: PageSeoData = {
  title: 'The Coral Room — Digital experiences built to be seen, trusted, and chosen',
  description:
    'We help ambitious brands turn scattered clicks into customers through sharper identity, smarter websites, and performance-led marketing.',
};

/** Every static marketing route that gets admin-editable SEO, in the order shown in /admin/seo. */
export const SEO_ROUTES: { path: string; label: string; title: string; description: string }[] = [
  {
    path: '/',
    label: 'Homepage',
    title: 'The Coral Room — Digital experiences built to be seen, trusted, and chosen',
    description:
      'We help ambitious brands turn scattered clicks into customers through sharper identity, smarter websites, and performance-led marketing.',
  },
  {
    path: '/design',
    label: 'Design',
    title: 'Design Services — Brand, UI/UX & Creative | Coral Room',
    description:
      'Brand identity, UI/UX, packaging, and campaign visuals built on our Fourth Dimension™ framework — design that looks consistent and moves people to choose you.',
  },
  {
    path: '/development',
    label: 'Development',
    title: 'Website & Ecommerce Development | The Coral Room',
    description:
      'Fast, responsive websites, ecommerce stores, WordPress and Shopify builds, and custom CMS solutions engineered to look sharp and support real business growth.',
  },
  {
    path: '/optimisation',
    label: 'Optimisation',
    title: 'Website Optimisation — CRO, SEO & Speed | Coral Room',
    description:
      'Cleaner SEO, faster load times, stronger pages, and clearer journeys — we improve the website you already have so it ranks and converts better.',
  },
  {
    path: '/marketing',
    label: 'Marketing',
    title: 'Digital Marketing — Content, CRM & Paid Media',
    description:
      'Content, email, automation, CRM, and paid campaigns working toward one goal: attract better leads and build a pipeline you can measure and grow.',
  },
  {
    path: '/marketing-campaigns',
    label: 'Marketing Campaigns',
    title: 'Marketing Campaigns That Drive Growth',
    description:
      'Full-journey campaign strategy and execution — attract, capture, nurture, and grow — planned end-to-end for measurable pipeline.',
  },
  {
    path: '/paid-advertising',
    label: 'Paid Advertising',
    title: 'Paid Advertising — Meta, Google & LinkedIn Ads',
    description:
      'Paid campaigns across Meta, Google, LinkedIn, TikTok, and Snapchat with sharp targeting, strong creative, and a focus on return, not wasted clicks.',
  },
  {
    path: '/seo-search-visibility',
    label: 'SEO & Search Visibility',
    title: 'SEO & Search Visibility Services | Coral Room',
    description:
      'On-page, off-page, and technical SEO plus local and AI/GEO search visibility — built to help the right customers find, trust, and choose you.',
  },
  {
    path: '/web-development-company-lahore',
    label: 'Web Development Company in Lahore',
    title: 'Web Development Company in Lahore | The Coral Room',
    description:
      'The Coral Room is a web development company in Lahore building fast, responsive websites, ecommerce stores, WordPress and Shopify sites and custom CMS.',
  },
  {
    path: '/digital-marketing-agency-lahore',
    label: 'Digital Marketing Agency in Lahore',
    title: 'Digital Marketing Agency in Lahore | The Coral Room',
    description:
      'The Coral Room is a digital marketing agency in Lahore running paid ads, social content, email, automation and lead pipelines, with every campaign measured.',
  },
  {
    path: '/social-media-marketing-lahore',
    label: 'Social Media Marketing Agency in Lahore',
    title: 'Social Media Marketing Agency in Lahore | The Coral Room',
    description:
      'Social media marketing agency in Lahore for content, Meta ads and paid campaigns with clear reporting. Book a discovery call.',
  },
  {
    path: '/branding-agency-lahore',
    label: 'Branding Agency in Lahore',
    title: 'Branding Agency in Lahore | The Coral Room',
    description:
      'Branding agency in Lahore for brand strategy, logo and identity design, and guidelines that work across print, packaging and web. Book a discovery call.',
  },
  {
    path: '/packaging-design-lahore',
    label: 'Packaging Design in Lahore',
    title: 'Packaging Design in Lahore | The Coral Room',
    description:
      'Packaging design in Lahore for food, beverage and retail brands: labels, boxes and print-ready artwork on a clear brand identity. Book a discovery call.',
  },
  {
    path: '/fourth-dimension-framework',
    label: 'Fourth Dimension™ Framework',
    title: 'The Fourth Dimension™ Framework',
    description:
      'Our four-stage process — Discover, Define, Develop, Drive — for turning scattered ideas into focused digital work that performs after launch.',
  },
  {
    path: '/portfolio',
    label: 'Portfolio',
    title: 'Our Portfolio — Client Work & Case Studies',
    description:
      'Branding, website, ecommerce, marketing, and optimisation work shaped around each client\'s goals and next stage of growth — browse the case studies.',
  },
  {
    path: '/about',
    label: 'About Us',
    title: 'About Us — Team Behind the Coral Room',
    description:
      'Senior people, clear ownership, one shared standard — meet the team shaping your brand, building your website, and growing your digital presence.',
  },
  {
    path: '/book-a-call',
    label: 'Book a Call',
    title: 'Book a Discovery Call | The Coral Room',
    description:
      'Tell us what you\'re building, fixing, or trying to grow. We\'ll review your details and come back with a clear next step.',
  },
  {
    path: '/journal',
    label: 'Journal',
    title: 'The Coral Room Journal — Marketing & Web Insights',
    description:
      'Digital tips and tricks to help you improve efficiency, be more productive, and grow your business, from The Coral Room.',
  },
  {
    path: '/privacy-policy',
    label: 'Privacy Policy',
    title: 'Privacy Policy | The Coral Room',
    description:
      'Learn how The Coral Room collects, protects, and manages your personal information and privacy.',
  },
];

// Cached like the rest of the public content (see lib/publicData); saving a page
// in /admin/seo revalidates the tag. /portfolio renders on every request, so
// without this its metadata would wait on the database each time.
const readPageSeo = unstable_cache(
  async (path: string) =>
    prisma.pageSeo.findUnique({ where: { path }, select: { title: true, description: true } }),
  ['page-seo'],
  { tags: [CACHE_TAGS.pageSeo], revalidate: PUBLIC_DATA_REVALIDATE_SECONDS }
);

/** Page SEO for a static route, read from the database with a safe fallback. */
export async function getPageSeo(path: string): Promise<PageSeoData> {
  try {
    const row = await readPageSeo(path);
    if (row) return { title: row.title, description: row.description };
  } catch (err) {
    console.error(`Error fetching PageSeo for "${path}":`, err);
  }
  const fallback = SEO_ROUTES.find((r) => r.path === path);
  return fallback ? { title: fallback.title, description: fallback.description } : DEFAULT_SEO;
}

/** Canonical www URL for a given route path (e.g. "/" -> "https://www.thecoralroom.co/"). */
export function canonicalUrl(path: string): string {
  const clean = path === '/' ? '/' : `/${path.replace(/^\/+|\/+$/g, '')}`;
  return `${SITE_URL}${clean}`;
}

/** Builds Next.js Metadata with canonical URL and matching og:url on www.thecoralroom.co. */
export async function buildPageMetadata(
  path: string,
  formatTitle?: (seoTitle: string) => string
): Promise<Metadata> {
  const seo = await getPageSeo(path);
  const title = formatTitle ? formatTitle(seo.title) : seo.title;
  const url = canonicalUrl(path);
  return {
    title,
    description: seo.description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description: seo.description,
      url,
      type: 'website',
      siteName: SITE_NAME,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: seo.description,
    },
  };
}
