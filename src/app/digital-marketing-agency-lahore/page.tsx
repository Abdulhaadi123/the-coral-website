import type { Metadata } from 'next';
import { getTestimonials } from '@/lib/publicData';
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
  type FaqItem,
} from '@/components/local-landing/sections';
import { Reviews } from '@/components/local-landing/Reviews';
import { reviewsFromRows } from '@/components/local-landing/reviewData';
import { plainText } from '@/components/local-landing/ui';

const PATH = '/digital-marketing-agency-lahore';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata('/digital-marketing-agency-lahore');
}

const FAQ: FaqItem[] = [
  {
    q: 'How much does digital marketing cost in Lahore?',
    a: [
      'The cost depends on which channels you run, how many campaigns you need and how much creative they require. We scope it after a discovery call, so the plan matches your goal and budget.',
    ],
  },
  {
    q: 'Which platforms do you run ads on?',
    a: ['We run paid campaigns on Meta, Google, LinkedIn, TikTok and Snapchat. We recommend channels after learning where your buyers are.'],
  },
  {
    q: 'Do you work with businesses outside Lahore?',
    a: [
      'Yes. The Coral Room has offices in Lahore and New Jersey, with teams in the US, Canada and Pakistan, so we work with local and international clients.',
    ],
  },
  {
    q: 'How do you measure results?',
    a: [
      'Every campaign has its tracking defined before launch, covering ads, landing pages and CRM. You see which activity produces leads, not only clicks.',
    ],
  },
  {
    q: 'Can you also build or redesign our website?',
    a: [
      'Yes. Our ',
      { href: '/development', text: 'development' },
      ' and ',
      { href: '/design', text: 'design' },
      ' teams build the pages your campaigns send people to, so the marketing and the site work as one system.',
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

export default async function DigitalMarketingAgencyLahorePage() {
  // The same featured testimonials the homepage shows (admin panel -> Client Reviews).
  const reviews = reviewsFromRows(await getTestimonials());

  return (
    <LocalLandingShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqSchema) }} />

      <Hero
        eyebrow="Digital marketing · Lahore"
        line1="Digital Marketing Agency in Lahore"
        lead="for"
        accent="Measurable Growth"
        paragraph={[
          'The Coral Room is a digital marketing agency in Lahore. We plan and run paid ads,',
          'social content, email, automation and lead pipelines, so every campaign has a reason,',
          'a route and a way to measure it.',
        ]}
      />

      <Chips
        items={[
          { icon: 'chip-globe.webp', label: 'Paid advertising', color: '#000' },
          { icon: 'chip-wordpress.webp', label: 'Social and content', color: '#101828' },
          { icon: 'chip-shopify.webp', label: 'Email marketing', color: '#020202' },
          { icon: 'chip-cart.webp', label: 'Marketing automation', color: '#020202' },
          { icon: 'chip-cms.webp', label: 'CRM setup', color: '#020202' },
          { icon: 'chip-api.webp', label: 'Lead pipelines', color: '#020202' },
        ]}
      />

      <Intro
        title="What does a digital marketing agency in Lahore do?"
        titleTop={166}
        copyTop={167.27}
        strong="A digital marketing agency plans, runs and measures the online activity that brings you customers. That usually means paid ads, social and content, email, and the systems that track and follow up on leads."
        body="The difference between agencies is how well those parts connect. At The Coral Room we link messaging, campaigns, CRM and automation, so each touchpoint has a purpose. Good marketing is not about posting more or spending more."
      />

      <Services
        title="Which digital marketing services do we offer?"
        titleTop={128.53}
        titleWidth={376.534}
        titleAngle={125.57}
        intro="We cover paid advertising, social and content, email and automation, and lead pipeline and CRM setup. You can start with one service or run them together."
        height={1955.537}
        col2={720.47}
        col3={1201}
        rowHeight={315.069}
        rows={[
          {
            label: 'Paid advertising',
            cover: 'Campaigns on Meta, Google, LinkedIn, TikTok and Snapchat, with creative and tracking set up together.',
            best: ['Businesses that want leads or sales from paid channels. See ', { href: '/paid-advertising', text: 'paid advertising' }, '.'],
            color: '#9cd16c',
            top: 79.54,
            labelWidth: 329.948,
          },
          {
            label: 'Social and content',
            cover: 'Content plans, campaign creative and copy for ads, social and email.',
            best: [
              'Brands that need a steady, clear voice across channels. See ',
              { href: '/social-media-marketing-lahore', text: 'social media marketing in Lahore' },
              '.',
            ],
            color: '#70ab5d',
            top: 97.54,
            labelWidth: 305.725,
          },
          {
            label: 'Email and automation',
            cover: 'Nurture journeys, follow-ups, lead scoring and conversion triggers.',
            best: ['Teams with leads that go cold after the first contact.'],
            color: '#59acb1',
            top: 97.54,
            labelWidth: 341.98,
          },
          {
            label: 'Lead pipeline and CRM',
            cover: 'Landing pages, forms, CRM stages and reporting connected into one flow.',
            best: ['Companies that want to see which campaigns produce real leads.'],
            color: '#3c95b9',
            top: 95.03,
            labelWidth: 384.643,
          },
        ]}
        afterTop={1820.36}
        afterWidth={793.287}
        after={[
          [
            'Need a website or brand first? We also offer ',
            { href: '/branding-agency-lahore', text: 'branding in Lahore' },
            ' and ',
            { href: '/web-development-company-lahore', text: 'web development in Lahore' },
          ],
          'under the same roof.',
        ]}
        afterColor="#000"
      />

      <Process
        title="How does a campaign run with The Coral Room?"
        textTop={346}
        text={
          <>
            Every project follows four steps, from discovery call to ongoing testing. Each step is tied to our{' '}
            <strong>Fourth Dimension™ framework, which keeps strategy, design, code and growth</strong> connected.
          </>
        }
        note={[
          'Read how we ',
          { href: '/journal/how-to-choose-a-digital-marketing-agency', text: 'choose and brief a digital marketing agency' },
          ' or see ',
          { href: '/journal/social-media-marketing-packages-in-pakistan', text: 'social media marketing packages in Pakistan' },
          '.',
        ]}
        steps={[
          {
            title: 'Discovery call',
            text: 'We learn your goal, your audience and what you already run.',
            top: 289.54,
            height: 239.424,
            icon: { src: 'step-phone.svg', x: -0.1, y: 66.8, w: 45.8, h: 45.8 },
          },
          {
            title: 'Plan',
            text: 'Each campaign gets a reason, a route and a way to measure results before anything launches',
            top: 607.22,
            height: 269.933,
            icon: { src: 'step-plan.svg', x: 1.98, y: 45.14, w: 51.83, h: 45.67 },
          },
          {
            title: 'Build and Launch',
            text: 'Creative, tracking, CRM and automation go live together so nothing is added later as an afterthought',
            top: 955.4,
            height: 239.424,
            icon: { src: 'step-rocket.svg', x: -0.1, y: 49.95, w: 48.908, h: 46.952 },
          },
          {
            title: 'Test and improve',
            text: 'We review what the numbers show and adjust creative, targeting and budget.',
            top: 1273.08,
            height: 239.424,
            icon: { src: 'step-list.webp', x: -0.1, y: 34.28, w: 49, h: 49 },
          },
        ]}
      />

      <Faq
        title="What do people ask about digital marketing in Lahore?"
        titleTop={188}
        height={1219}
        items={FAQ}
        watermark={{ src: 'watermark-social-media.webp', x: -87, y: 566, size: 726 }}
      />

      <FourthDimension
        above={190}
        height={964}
        paragraphs={[
          'Our optimisation work follows the same Fourth Dimension™ framework, even when we did not build the original website.',
          'We look at the full picture: brand, structure, content, search, user behaviour, speed, and conversion. Then we improve what matters most.',
        ]}
      />

      <Cta
        lines={['Ready to turn your marketing into', 'a stronger pipeline?']}
        text="Tell us what you want to grow. We will tell you honestly whether we are the right fit."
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
