import type { Metadata } from 'next';
import { getTestimonials } from '@/lib/publicData';
import { buildPageMetadata } from '@/lib/seo';
import {
  buildLocalLandingSchemas,
  Chips,
  Cta,
  Faq,
  FourthDimension,
  Hero,
  Intro,
  LocalLandingSchemas,
  LocalLandingShell,
  Process,
  Services,
  Why,
  type FaqItem,
} from '@/components/local-landing/sections';
import { Reviews } from '@/components/local-landing/Reviews';
import { reviewsFromRows } from '@/components/local-landing/reviewData';

const PATH = '/branding-agency-lahore';
const DESCRIPTION =
  'Branding agency in Lahore for brand strategy, logo and identity design, and guidelines that work across print, packaging and web. Book a discovery call.';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata(PATH);
}

const FAQ: FaqItem[] = [
  {
    q: 'How long does a branding project take?',
    a: [
      'The timeline depends on the size of the brand and how quickly feedback comes. We agree it in writing after the discovery call.',
    ],
  },
  {
    q: 'How much does branding cost in Lahore?',
    a: [
      'The cost depends on what the brand needs: strategy, identity, guidelines and rollout. We scope it after a discovery call so the plan matches your goal and budget.',
    ],
  },
  {
    q: 'Do you work with businesses outside Lahore?',
    a: [
      'Yes. The Coral Room has offices in Lahore and New Jersey, with teams in the US, Canada and Pakistan, so we work with local and international clients.',
    ],
  },
  {
    q: 'What do I receive at the end?',
    a: [
      'Final logo files, colours and fonts, brand guidelines and the applications agreed in the proposal, ready for your team, printers and developers.',
    ],
  },
  {
    q: 'Can you also design our packaging and build our website?',
    a: [
      'Yes. Our ',
      { href: '/design', text: 'design' },
      ' and ',
      { href: '/development', text: 'development' },
      ' teams build on the same identity, so ',
      { href: '/packaging-design-lahore', text: 'packaging' },
      ', website and campaigns look like one brand.',
    ],
  },
];

const schemas = buildLocalLandingSchemas({
  path: PATH,
  breadcrumbName: 'Branding Agency in Lahore',
  serviceName: 'Branding in Lahore',
  serviceType: 'Branding and brand identity design',
  description: DESCRIPTION,
  faq: FAQ,
});

export default async function BrandingAgencyLahorePage() {
  const reviews = reviewsFromRows(await getTestimonials());

  return (
    <LocalLandingShell>
      <LocalLandingSchemas schemas={schemas} />

      <Hero
        eyebrow="Branding · Lahore"
        line1="Branding Agency in Lahore"
        lead="for Brands"
        accent="Built to Be Remembered"
        paragraph={[
          'The Coral Room is a branding agency in Lahore. We define how your business looks,',
          'sounds and is remembered, then build the identity and guidelines your team can',
          'use everywhere, from packaging to the website.',
        ]}
      />

      <Chips
        items={[
          { icon: 'chip-globe.webp', label: 'Brand strategy', color: '#000' },
          { icon: 'chip-wordpress.webp', label: 'Logo and identity', color: '#101828' },
          { icon: 'chip-cms.webp', label: 'Brand guidelines', color: '#020202' },
          { icon: 'chip-cart.webp', label: 'Packaging', color: '#020202' },
          { icon: 'chip-shopify.webp', label: 'Website and digital', color: '#020202' },
          { icon: 'chip-api.webp', label: 'Brand rollout', color: '#020202' },
        ]}
      />

      <Intro
        title="What does a branding agency in Lahore do?"
        titleTop={166}
        copyTop={167.27}
        strong="A branding agency decides how your business is positioned, then designs the identity that expresses it. That covers strategy, name and logo, colour, typography and the rules that keep everything consistent."
        body="A logo on its own is not a brand. A brand works when the identity, the message and the places customers meet you all agree. At The Coral Room the same team handles design, web development and marketing, so the identity is built to be used, not only admired."
      />

      <Services
        title="Which branding services do we offer?"
        titleTop={128.53}
        titleWidth={390}
        titleAngle={125.57}
        intro="We offer brand strategy, logo and identity design, brand guidelines and a rollout across the places your brand appears. You can start with one service or take the full system."
        height={1955.537}
        col2={720.47}
        col3={1201}
        rowHeight={315.069}
        rows={[
          {
            label: 'Brand strategy',
            cover: 'Positioning, audience, voice and the idea the brand stands for.',
            best: ['Businesses launching, repositioning or entering a new market.'],
            color: '#9cd16c',
            top: 90,
            labelWidth: 340,
          },
          {
            label: 'Logo and identity',
            cover: 'Logo, colour, typography and supporting graphic elements.',
            best: ['New brands, or brands that have outgrown their first logo.'],
            color: '#70ab5d',
            top: 90,
            labelWidth: 340,
          },
          {
            label: 'Brand guidelines',
            cover: 'A clear document covering logo use, colour, type, tone and layout.',
            best: ['Teams that work with printers, freelancers and agencies.'],
            color: '#59acb1',
            top: 90,
            labelWidth: 360,
          },
          {
            label: 'Brand rollout',
            cover: 'Stationery, social templates, packaging and website design in the same system.',
            best: [
              'Brands ready to go to market consistently. See ',
              { href: '/packaging-design-lahore', text: 'packaging design' },
              '.',
            ],
            color: '#3c95b9',
            top: 90,
            labelWidth: 340,
          },
        ]}
        afterTop={1820.36}
        afterWidth={860}
        after={[
          [
            'Explore our wider ',
            { href: '/design', text: 'design' },
            ', ',
            { href: '/development', text: 'web development' },
            ' and ',
            { href: '/marketing', text: 'marketing' },
          ],
          'capabilities under the same roof.',
        ]}
        afterColor="#000"
      />

      <Process
        title="How does a branding project run with The Coral Room?"
        textTop={346}
        text={
          <>
            Every branding project follows four steps, from a discovery call to a finished system. Each step is tied to our{' '}
            <strong>Fourth Dimension™ framework, which keeps strategy, design, code and growth</strong> connected.
          </>
        }
        note={[
          'Read how to ',
          { href: '/journal/how-to-choose-a-digital-marketing-agency', text: 'choose and brief an agency' },
          ', or explore our ',
          { href: '/design', text: 'creative and design process' },
          '.',
        ]}
        steps={[
          {
            title: 'Discovery call',
            text: 'We learn about your business, your customers and what the brand needs to do.',
            top: 289.54,
            height: 239.424,
            icon: { src: 'step-phone.svg', x: -0.1, y: 66.8, w: 45.8, h: 45.8 },
          },
          {
            title: 'Strategy and direction',
            text: 'We agree who the brand is for and what it should say before any design starts.',
            top: 607.22,
            height: 269.933,
            icon: { src: 'step-plan.svg', x: 1.98, y: 45.14, w: 51.83, h: 45.67 },
          },
          {
            title: 'Design',
            text: 'We develop identity routes, then refine the one you choose across the core applications.',
            top: 955.4,
            height: 239.424,
            icon: { src: 'step-pen.webp', x: -0.1, y: 43.14, w: 49, h: 49 },
          },
          {
            title: 'Guidelines and handover',
            text: 'You receive final files and guidelines, ready for your team, printers and developers.',
            top: 1273.08,
            height: 239.424,
            icon: { src: 'step-rocket.svg', x: -0.1, y: 35.99, w: 48.908, h: 46.952 },
          },
        ]}
      />

      <Why
        title="Why work with a Lahore-based branding team?"
        strong="A local team means direct conversations, workshops in person and an office you can visit. We are based at 40-Broadway Commercial, Park View City, Lahore, with a second office in New Jersey, USA."
        body="You deal with senior people who take clear ownership of the work. That keeps feedback short and decisions clear across strategy, identity and rollout."
        closing={[
          'See branding work in our ',
          { href: '/portfolio', text: 'portfolio' },
          ', including ',
          { href: '/portfolio/mochae-brand-identity', text: 'Mochae' },
          ', ',
          { href: '/portfolio/crewtix-brand-identity', text: 'Crewtix' },
          ', ',
          { href: '/portfolio/kaelvo-brand-identity', text: 'Kaelvo' },
          ' and ',
          { href: '/portfolio/ascent-brand-identity', text: 'Ascent' },
          '.',
        ]}
      />

      <Faq
        title="What do people ask about branding in Lahore?"
        titleTop={188}
        height={1320}
        items={FAQ}
        watermark={{ src: 'watermark-web-development.webp', x: -225, y: 512, size: 886 }}
      />

      <FourthDimension
        above={190}
        height={964}
        paragraphs={[
          'Every identity we design follows the Fourth Dimension™ framework, so your brand looks consistent whether someone finds you on a shelf, website or ad.',
          'We connect positioning, visual identity, digital experience and rollout so your team has one coherent system to grow with.',
        ]}
      />

      <Cta
        lines={['Ready to build a brand', 'people remember?']}
        text="Tell us about your business. We will tell you honestly whether we are the right fit."
      />

      <Reviews
        title="What Our Clients Say"
        intro={[
          'Real feedback from brands we’ve helped build, improve, and grow.',
          'Hear from clients who trusted The Coral Room to sharpen their brand, strengthen their digital presence, and turn ideas into measurable business results',
        ]}
        items={reviews}
      />
    </LocalLandingShell>
  );
}
