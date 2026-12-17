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

const PATH = '/social-media-marketing-lahore';
const DESCRIPTION =
  'Social media marketing agency in Lahore for content, Meta ads and paid campaigns with clear reporting. Book a discovery call.';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata(PATH);
}

const FAQ: FaqItem[] = [
  {
    q: 'How much does social media marketing cost in Lahore?',
    a: [
      'The cost depends on how many channels, how much creative and how much ad budget you need. We scope it after a discovery call.',
    ],
  },
  {
    q: 'Do you manage the ads as well as the content?',
    a: [
      'Yes. The same team plans the content, builds the ads and reads the results, so the message stays consistent.',
    ],
  },
  {
    q: 'How do you report results?',
    a: [
      'You receive a plain monthly report showing spend, enquiries and what we will change next. We set up tracking before ads start.',
    ],
  },
  {
    q: 'Can you work with a small ad budget?',
    a: [
      'Yes. We recommend a budget based on your goal, test first and scale only what works. We agree it with you before anything is spent.',
    ],
  },
  {
    q: 'Do you work with businesses outside Lahore?',
    a: [
      'Yes. The Coral Room has offices in Lahore and New Jersey, so we work with local and international clients.',
    ],
  },
];

const schemas = buildLocalLandingSchemas({
  path: PATH,
  breadcrumbName: 'Social Media Marketing Agency in Lahore',
  serviceName: 'Social media marketing in Lahore',
  serviceType: 'Social media marketing',
  description: DESCRIPTION,
  faq: FAQ,
});

export default async function SocialMediaMarketingLahorePage() {
  const reviews = reviewsFromRows(await getTestimonials());

  return (
    <LocalLandingShell>
      <LocalLandingSchemas schemas={schemas} />

      <Hero
        eyebrow="Social media marketing · Lahore"
        line1="Social Media Marketing Agency in Lahore"
        lead="That"
        accent="Brings Enquiries"
        paragraph={[
          'The Coral Room is a social media marketing agency in Lahore. We plan the content,',
          'design the creative, run paid campaigns and report on the numbers, so social',
          'media supports enquiries and not only followers.',
        ]}
      />

      <Chips
        items={[
          { icon: 'chip-cms.webp', label: 'Content planning', color: '#000' },
          { icon: 'chip-wordpress.webp', label: 'Social creative', color: '#101828' },
          { icon: 'chip-globe.webp', label: 'Meta ads', color: '#020202' },
          { icon: 'chip-api.webp', label: 'Google Ads', color: '#020202' },
          { icon: 'chip-shopify.webp', label: 'Reporting', color: '#020202' },
          { icon: 'chip-cart.webp', label: 'Lead follow-up', color: '#020202' },
        ]}
      />

      <Intro
        title="What does a social media marketing agency in Lahore do?"
        titleTop={166}
        copyTop={167.27}
        strong="A social media marketing agency plans what you post, designs it, runs paid campaigns and measures the result. The aim is to connect social activity to enquiries, sales or bookings."
        body="Posting often is not a strategy. A plan needs a message, a route from the post to your site or phone, and a way to see what worked. We connect the content with paid advertising, tracking and follow-up, so the numbers are readable."
      />

      <Services
        title="Which social media marketing services do we offer?"
        titleTop={128.53}
        titleWidth={420}
        titleAngle={125.57}
        intro="We offer content planning, social creative, paid campaigns and reporting. You can start with one part or run them together."
        height={1955.537}
        col2={720.47}
        col3={1201}
        rowHeight={315.069}
        rows={[
          {
            label: 'Content and creative',
            cover: 'Monthly content themes, post design, short video direction and copy matched to your brand.',
            best: ['Brands that need a steady, clear voice.'],
            color: '#9cd16c',
            top: 79.54,
            labelWidth: 360,
          },
          {
            label: 'Meta ads',
            cover: 'Facebook and Instagram campaigns with creative testing and tracking set up before launch.',
            best: ['Businesses that want enquiries or sales from social. See ', { href: '/paid-advertising', text: 'paid advertising' }, '.'],
            color: '#70ab5d',
            top: 97.54,
            labelWidth: 320,
          },
          {
            label: 'Paid campaigns on other platforms',
            cover: 'Google, LinkedIn, TikTok and Snapchat campaigns when your buyers are there.',
            best: ['Businesses with a defined audience and goal.'],
            color: '#59acb1',
            top: 70,
            labelWidth: 420,
          },
          {
            label: 'Reporting and follow-up',
            cover: 'A plain monthly report with spend, enquiries and next steps, plus lead follow-up set up with your team.',
            best: ['Teams that want to see what works.'],
            color: '#3c95b9',
            top: 84,
            labelWidth: 384.643,
          },
        ]}
        afterTop={1820.36}
        afterWidth={860}
        after={[
          [
            'Read about ',
            { href: '/journal/social-media-marketing-packages-in-pakistan', text: 'what social media marketing packages in Pakistan should include' },
            ', or plan ',
            { href: '/journal/meta-ads-creative-testing-a-practical-plan', text: 'Meta ads creative testing' },
            '.',
          ],
          'Need broader growth support? See digital marketing in Lahore.',
        ]}
        afterColor="#000"
      />

      <Process
        title="How does a social media campaign run with The Coral Room?"
        textTop={346}
        text={
          <>
            Every project follows four steps, from discovery call to ongoing testing. Each step is tied to our{' '}
            <strong>Fourth Dimension™ framework, which keeps strategy, design, code and growth</strong> connected.
          </>
        }
        note={[
          'See how social media fits into our full ',
          { href: '/digital-marketing-agency-lahore', text: 'digital marketing in Lahore' },
          ' service or ',
          { href: '/branding-agency-lahore', text: 'branding in Lahore' },
          '.',
        ]}
        steps={[
          {
            title: 'Discovery call',
            text: 'We learn your goal, your customers and what you already post or run.',
            top: 289.54,
            height: 239.424,
            icon: { src: 'step-phone.svg', x: -0.1, y: 66.8, w: 45.8, h: 45.8 },
          },
          {
            title: 'Plan',
            text: 'We set the message, channels, content themes and tracking before anything launches.',
            top: 607.22,
            height: 269.933,
            icon: { src: 'step-plan.svg', x: 1.98, y: 45.14, w: 51.83, h: 45.67 },
          },
          {
            title: 'Create and launch',
            text: 'Content, ads and tracking go live together so results can be read from day one.',
            top: 955.4,
            height: 239.424,
            icon: { src: 'step-rocket.svg', x: -0.1, y: 49.95, w: 48.908, h: 46.952 },
          },
          {
            title: 'Report and improve',
            text: 'We review the numbers every month and adjust creative, targeting and budget.',
            top: 1273.08,
            height: 239.424,
            icon: { src: 'step-list.webp', x: -0.1, y: 34.28, w: 49, h: 49 },
          },
        ]}
      />

      <Why
        title="Why work with a Lahore-based social media team?"
        strong="A local team understands local buyers, languages and seasons, and you can meet us in person. We are based at 40-Broadway Commercial, Park View City, Lahore, with a second office in New Jersey, USA."
        body="You deal with senior people who take clear ownership of the work, connecting creative direction, paid ads and follow-up tracking in one place."
        closing={[
          'See related client work in our ',
          { href: '/portfolio', text: 'portfolio' },
          ', such as the ',
          { href: '/portfolio/the-vertical-launch', text: 'The Vertical launch campaign' },
          '.',
        ]}
      />

      <Faq
        title="What do people ask about social media marketing in Lahore?"
        titleTop={188}
        height={1260}
        items={FAQ}
        watermark={{ src: 'watermark-social-media.webp', x: -87, y: 566, size: 726 }}
      />

      <FourthDimension
        above={190}
        height={964}
        paragraphs={[
          'Our social and paid work follows the same Fourth Dimension™ framework, linking your brand identity, landing pages and campaign tracking.',
          'We look at the full picture: positioning, creative, audience targeting, landing experience and conversion. Then we improve what drives enquiries.',
        ]}
      />

      <Cta
        lines={['Ready to make social media', 'work harder?']}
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
