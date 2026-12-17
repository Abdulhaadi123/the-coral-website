import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';
import { serializeJsonLd } from '@/lib/jsonLd';
import {
  Chips,
  Cta,
  Faq,
  FourthDimension,
  Hero,
  Intro,
  LocalLandingShell,
  Process,
  Services,
  Why,
  type FaqItem,
} from '@/components/local-landing/sections';
import { plainText } from '@/components/local-landing/ui';

const PATH = '/web-development-company-lahore';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata('/web-development-company-lahore');
}

const FAQ: FaqItem[] = [
  {
    q: 'How much does a website cost in Lahore?',
    a: [
      'Cost depends on the platform, the number of pages and features, and whether you need ecommerce or custom functions. We scope it after a discovery call. See our guide to ',
      { href: '/journal/website-development-cost-in-pakistan', text: 'website development cost in Pakistan' },
      '.',
    ],
  },
  {
    q: 'Should I choose WordPress, Shopify or a custom build?',
    a: [
      'WordPress suits content-led sites, Shopify suits stores that want a managed checkout, and a custom build suits workflows that standard tools do not cover. We choose the stack around your goals rather than trends.',
    ],
  },
  {
    q: 'Will my website be SEO-ready?',
    a: [
      'Yes. We build with clean structure, fast loading and responsive layouts, and set up SEO and tracking basics. Rankings also depend on your content and competition, so we do not promise positions.',
    ],
  },
  {
    q: 'Do you support the website after launch?',
    a: ['Yes. Our website care and support covers updates, fixes, speed checks and backups.'],
  },
  {
    q: 'Do you build online stores?',
    a: [
      'Yes. We build Shopify stores and other ecommerce platforms. Read how to ',
      { href: '/journal/how-to-start-a-shopify-store-in-pakistan', text: 'start a Shopify store in Pakistan' },
      '.',
    ],
  },
];

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: plainText(item.a) },
  })),
};

export default function WebDevelopmentCompanyLahorePage() {
  return (
    <LocalLandingShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqSchema) }} />

      <Hero
        eyebrow="Web development · Lahore"
        line1="Web Development Company in Lahore"
        lead="for"
        accent="Fast, Scalable Websites"
        paragraph={[
          'The Coral Room is a web development company in Lahore. We build fast, responsive websites,',
          'ecommerce stores, WordPress and Shopify sites and custom CMS solutions, with the stack chosen',
          'around your goals, not trends.',
        ]}
      />

      <Chips
        items={[
          { icon: 'chip-globe.webp', label: 'Business websites', color: '#000' },
          { icon: 'chip-wordpress.webp', label: 'WordPress', color: '#101828' },
          { icon: 'chip-shopify.webp', label: 'Shopify stores', color: '#020202' },
          { icon: 'chip-cart.webp', label: 'Ecommerce platforms', color: '#020202' },
          { icon: 'chip-cms.webp', label: 'Custom CMS', color: '#020202' },
          { icon: 'chip-api.webp', label: 'Web applications', color: '#020202' },
        ]}
      />

      <Intro
        title={
          <>
            What does a<br />
            web development company in Lahore do?
          </>
        }
        titleTop={179}
        copyTop={180.27}
        strong="A web development company designs the structure behind your website and builds it so it loads fast, works on phones and is easy to manage. It also connects the site to the tools you use for tracking and sales."
        body="We build with the right structure behind the design: fast loading, responsive layouts, clean CMS setup, SEO-ready foundations and smooth front-end experience. The result is a site that looks polished, works reliably and can grow with your business."
      />

      <Services
        title="Which web development services do we offer?"
        titleTop={206}
        titleWidth={430}
        titleAngle={129.24}
        intro="We build business websites, WordPress sites, Shopify stores, ecommerce platforms, custom CMS and web applications, and we care for the site after launch."
        height={2262}
        col2={657}
        col3={1200}
        rowHeight={316.6}
        rows={[
          {
            label: 'Business websites',
            cover: 'Fast, responsive company sites with a clean structure and SEO-ready foundations.',
            best: ['Companies that need a clear, credible site.'],
            color: '#9cd16c',
            top: 96,
            labelWidth: 270,
          },
          {
            label: 'WordPress',
            cover: 'Flexible builds with a clean CMS setup your team can manage.',
            best: ['Content-led sites with regular updates.'],
            color: '#70ab5d',
            top: 112,
            labelWidth: 329,
          },
          {
            label: 'Shopify and ecommerce',
            cover: 'Store builds on Shopify or other ecommerce platforms.',
            best: ['Brands selling products online.'],
            color: '#59acb1',
            top: 99,
            labelWidth: 368,
          },
          {
            label: 'Custom CMS and web apps',
            cover: 'Custom content systems, portals, dashboards and booking systems.',
            best: ['Teams with workflows off-the-shelf tools do not fit.'],
            color: '#3c95b9',
            top: 96,
            labelWidth: 404,
          },
          {
            label: 'Website care and support',
            cover: 'Updates, fixes, speed checks and backups after launch.',
            best: ['Anyone who wants the site kept healthy.'],
            color: '#2f7c9b',
            top: 99,
            labelWidth: 388,
          },
        ]}
        afterTop={2127}
        afterWidth={719}
        after={[
          [
            'Learn more about our ',
            { href: '/development', text: 'web development' },
            ' work or the ',
            { href: '/design', text: 'design' },
          ],
          'that comes before it.',
        ]}
        afterColor="#1e2c45"
      />

      <Process
        title="How do we build a website?"
        textTop={291}
        text={
          <>
            Each build moves from discovery to launch in four steps, following our{' '}
            <strong>Fourth Dimension™ framework. Strategy, design, code and growth</strong> stay connected from the first call.
          </>
        }
        note={[
          'Compare options in our ',
          { href: '/journal/choosing-a-web-development-agency-checklist', text: 'checklist for choosing a web development agency' },
          '.',
        ]}
        steps={[
          {
            title: 'Discovery call',
            text: 'We discuss your goals, platform, tech stack and structure.',
            top: 289.54,
            height: 239.424,
            icon: { src: 'step-phone.svg', x: -0.1, y: 66.8, w: 45.8, h: 45.8 },
          },
          {
            title: 'Design to build',
            text: 'We translate the approved design carefully into mobile-first layouts.',
            top: 607.22,
            height: 269.933,
            icon: { src: 'step-pen.webp', x: -0.1, y: 43.14, w: 49, h: 49 },
          },
          {
            title: 'Test before launch',
            text: 'We test the key user journeys and set up SEO and tracking basics.',
            top: 955.4,
            height: 239.424,
            icon: { src: 'step-list.webp', x: -0.1, y: 47.95, w: 49, h: 49 },
          },
          {
            title: 'Launch and care',
            text: 'We hand over flexible content control and can keep the site updated and backed up.',
            top: 1273.08,
            height: 239.424,
            icon: { src: 'step-rocket.svg', x: -0.98, y: 35.99, w: 48.908, h: 46.952 },
          },
        ]}
      />

      <Why
        title="Why choose a Lahore-based web team?"
        strong="You work with a team you can reach directly, based at Park View City, Lahore, with a second office in New Jersey, USA. We are listed as a Webflow Professional Partner."
        body="We keep the codebase clean, the layouts mobile-first and the content easy for your team to control. We also test the key user journeys before launch."
        closing={[
          'See examples in our ',
          { href: '/portfolio', text: 'portfolio' },
          ', or explore ',
          { href: '/branding-agency-lahore', text: 'branding in Lahore' },
          ' and ',
          { href: '/digital-marketing-agency-lahore', text: 'digital marketing in Lahore' },
          '.',
        ]}
      />

      <Faq
        title="What do people ask about web development in Lahore?"
        titleTop={208}
        height={1290}
        items={FAQ}
        watermark={{ src: 'watermark-web-development.webp', x: -225, y: 512, size: 886 }}
      />

      <FourthDimension
        above={200}
        height={934}
        paragraphs={[
          'Our optimisation work follows the same Fourth Dimension™ framework, even when we did not build the original website.',
          'We look at the full picture: brand, structure, content, search, user behaviour, speed, and conversion. Then we improve what matters most.',
        ]}
      />

      <Cta
        lines={['Need a website that is fast, flexible', 'and built to last?']}
        text="Let's find out if we are the right fit. Tell us about your site and your goals."
      />
    </LocalLandingShell>
  );
}
