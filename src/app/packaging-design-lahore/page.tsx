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

const PATH = '/packaging-design-lahore';
const DESCRIPTION =
  'Packaging design in Lahore for food, beverage and retail brands: labels, boxes and print-ready artwork on a clear brand identity. Book a discovery call.';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata(PATH);
}

const FAQ: FaqItem[] = [
  {
    q: 'What do you need from me to start?',
    a: [
      'Your product details, the markets you sell in, any legal or regulatory text that must appear, and examples of packaging you like and dislike.',
    ],
  },
  {
    q: 'Do you handle printing?',
    a: [
      'We prepare print-ready files and guide your printer on materials and colour. Printing itself is arranged with the printer you choose.',
    ],
  },
  {
    q: 'Can you design packaging for several products at once?',
    a: [
      'Yes. We design one system first, then apply it across the range so new products fit in later.',
    ],
  },
  {
    q: 'How much does packaging design cost in Lahore?',
    a: [
      'The cost depends on the number of products, pack types and rounds of work. We scope it after a discovery call.',
    ],
  },
  {
    q: 'Do you also design the brand and logo?',
    a: [
      'Yes. Many packaging projects start with ',
      { href: '/branding-agency-lahore', text: 'branding' },
      ', handled by the same team.',
    ],
  },
];

const schemas = buildLocalLandingSchemas({
  path: PATH,
  breadcrumbName: 'Packaging Design in Lahore',
  serviceName: 'Packaging design in Lahore',
  serviceType: 'Packaging and label design',
  description: DESCRIPTION,
  faq: FAQ,
});

export default async function PackagingDesignLahorePage() {
  const reviews = reviewsFromRows(await getTestimonials());

  return (
    <LocalLandingShell>
      <LocalLandingSchemas schemas={schemas} />

      <Hero
        eyebrow="Packaging design · Lahore"
        line1="Packaging Design in Lahore"
        lead="That"
        accent="Works on the Shelf and Online"
        paragraph={[
          'The Coral Room designs packaging and labels for brands in Lahore and across',
          'Pakistan. We make the product clear, the brand consistent and the artwork',
          'ready for your printer and your product photos.',
        ]}
      />

      <Chips
        items={[
          { icon: 'chip-cms.webp', label: 'Label design', color: '#000' },
          { icon: 'chip-cart.webp', label: 'Box and pouch design', color: '#101828' },
          { icon: 'chip-wordpress.webp', label: 'Range systems', color: '#020202' },
          { icon: 'chip-api.webp', label: 'Print-ready artwork', color: '#020202' },
          { icon: 'chip-globe.webp', label: 'Brand identity', color: '#020202' },
          { icon: 'chip-shopify.webp', label: 'Product photography direction', color: '#020202' },
        ]}
      />

      <Intro
        title="What does packaging design in Lahore include?"
        titleTop={166}
        copyTop={167.27}
        strong="Packaging design covers the structure, layout, typography, colour and information on your pack, so customers understand the product quickly and recognise the brand. It ends with artwork prepared for printing."
        body="Good packaging does two jobs. It helps a shopper choose in seconds, and it carries the brand into photos, listings and social media. We design it together with the brand identity, so the pack does not look like a separate project."
      />

      <Services
        title="Which packaging services do we offer?"
        titleTop={128.53}
        titleWidth={390}
        titleAngle={125.57}
        intro="We design labels, boxes, pouches and bottles, then prepare print-ready files. You can start with a single product or ask for a system that covers the whole range."
        height={1955.537}
        col2={720.47}
        col3={1201}
        rowHeight={315.069}
        rows={[
          {
            label: 'Label design',
            cover: 'Front and back labels with a clear hierarchy, ingredients and legal text placed cleanly.',
            best: ['Food, beverage and personal care products.'],
            color: '#9cd16c',
            top: 88,
            labelWidth: 340,
          },
          {
            label: 'Box, pouch and bottle packs',
            cover: 'Pack layouts built on the printer’s dieline and the product’s size and material.',
            best: ['Retail products that need shelf presence.'],
            color: '#70ab5d',
            top: 72,
            labelWidth: 420,
          },
          {
            label: 'Range design',
            cover: 'One system that lets you add new flavours or sizes without redesigning each pack.',
            best: ['Brands planning more than one product.'],
            color: '#59acb1',
            top: 88,
            labelWidth: 340,
          },
          {
            label: 'Print-ready artwork',
            cover: 'Final files with colour, bleed and material notes for the printer.',
            best: [
              'Any pack going to print. Need the identity too? See ',
              { href: '/branding-agency-lahore', text: 'branding in Lahore' },
              '.',
            ],
            color: '#3c95b9',
            top: 88,
            labelWidth: 360,
          },
        ]}
        afterTop={1820.36}
        afterWidth={860}
        after={[
          [
            'Need the brand first? Explore ',
            { href: '/branding-agency-lahore', text: 'branding in Lahore' },
            ' or our wider ',
            { href: '/design', text: 'design' },
          ],
          'and ecommerce capabilities.',
        ]}
        afterColor="#000"
      />

      <Process
        title="How does a packaging project run with The Coral Room?"
        textTop={346}
        text={
          <>
            Every packaging project follows four steps, from a brief to print-ready files. Each step is tied to our{' '}
            <strong>Fourth Dimension™ framework, which keeps strategy, design, code and growth</strong> connected.
          </>
        }
        note={[
          'Selling online as well? Our ',
          { href: '/development', text: 'web development' },
          ' team can build the store, and the ',
          { href: '/marketing', text: 'marketing' },
          ' team can launch it.',
        ]}
        steps={[
          {
            title: 'Brief',
            text: 'We collect the product details, your customers, where it will be sold and the legal text it needs.',
            top: 289.54,
            height: 239.424,
            icon: { src: 'step-phone.svg', x: -0.1, y: 66.8, w: 45.8, h: 45.8 },
          },
          {
            title: 'Direction',
            text: 'We agree the structure, hierarchy and visual route before detailed design.',
            top: 607.22,
            height: 269.933,
            icon: { src: 'step-plan.svg', x: 1.98, y: 45.14, w: 51.83, h: 45.67 },
          },
          {
            title: 'Design',
            text: 'We design the pack or label with its variants, then refine it with your feedback.',
            top: 955.4,
            height: 239.424,
            icon: { src: 'step-pen.webp', x: -0.1, y: 43.14, w: 49, h: 49 },
          },
          {
            title: 'Artwork',
            text: 'You receive print-ready files and notes your printer can follow.',
            top: 1273.08,
            height: 239.424,
            icon: { src: 'step-list.webp', x: -0.1, y: 34.28, w: 49, h: 49 },
          },
        ]}
      />

      <Why
        title="Why work with a Lahore-based packaging team?"
        strong="A local team can look at samples and printed proofs with you, and talk to printers in the same city. We are based at 40-Broadway Commercial, Park View City, Lahore, with a second office in New Jersey, USA."
        body="You deal with senior people who take clear ownership of the work, keeping identity, product hierarchy and print specifications aligned."
        closing={[
          'See packaging work in our portfolio: ',
          { href: '/portfolio/elovira-packaging', text: 'Elovira' },
          ', ',
          { href: '/portfolio/noura-packaging', text: 'Noura' },
          ' and ',
          { href: '/portfolio/mochae-brand-identity', text: 'Mochae' },
          '. Need the brand first? See ',
          { href: '/design', text: 'design' },
          '.',
        ]}
      />

      <Faq
        title="What do people ask about packaging design in Lahore?"
        titleTop={188}
        height={1320}
        items={FAQ}
        watermark={{ src: 'watermark-web-development.webp', x: -225, y: 512, size: 886 }}
      />

      <FourthDimension
        above={190}
        height={964}
        paragraphs={[
          'Our packaging work connects directly with the Fourth Dimension™ framework, so your shelf presence, brand guidelines and online store speak the same visual language.',
          'From initial positioning to dielines and launch photography direction, every step supports recognition and conversion.',
        ]}
      />

      <Cta
        lines={['Ready to design packaging', 'that sells?']}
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
