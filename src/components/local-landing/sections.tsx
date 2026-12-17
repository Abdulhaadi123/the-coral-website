import { Fragment, type ReactNode } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import FooterSection from '@/components/FooterSection';
import { serializeJsonLd, type JsonLdObject } from '@/lib/jsonLd';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { FourthDimensionArt } from './FourthDimensionArt';
import { ProcessRail } from './ProcessRail';
import { ArrowCircle, Rich, img, plainText, vars, type Part } from './ui';
import './local-landing.css';

export const LAHORE_CONTACT = {
  phone: '0311 4550300',
  telHref: 'tel:+923114550300',
  whatsappHref: 'https://wa.me/923114550300',
  addressLine: 'The Coral Room, 40-Broadway Commercial, Park View City, Lahore 54000',
} as const;

function WhatsAppBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="ll-contact-icon">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.82 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.26-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2.01.89 2.15.07.15.12.32.02.51-.1.19-.15.31-.29.48-.14.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.26 1.64 2.04 1.13 1 2.08 1.32 2.38 1.46.29.15.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.7-.17 1.38z" />
    </svg>
  );
}

function PhoneBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="ll-contact-icon">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

/** Builds Service + FAQPage + BreadcrumbList JSON-LD for a Lahore service landing page. */
export function buildLocalLandingSchemas({
  path,
  breadcrumbName,
  serviceName,
  serviceType,
  description,
  faq,
}: {
  path: string;
  breadcrumbName: string;
  serviceName: string;
  serviceType: string;
  description: string;
  faq: FaqItem[];
}): JsonLdObject[] {
  const pageUrl = `${SITE_URL}${path}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: serviceName,
      serviceType,
      url: pageUrl,
      description,
      areaServed: [
        { '@type': 'City', name: 'Lahore' },
        { '@type': 'Country', name: 'Pakistan' },
      ],
      provider: {
        '@type': 'ProfessionalService',
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        telephone: '+92-311-4550300',
        address: {
          '@type': 'PostalAddress',
          streetAddress: '40-Broadway Commercial, Park View City',
          addressLocality: 'Lahore',
          postalCode: '54000',
          addressCountry: 'PK',
        },
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: plainText(item.a) },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: breadcrumbName, item: pageUrl },
      ],
    },
  ];
}

export function LocalLandingSchemas({ schemas }: { schemas: JsonLdObject[] }) {
  return (
    <>
      {schemas.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
        />
      ))}
    </>
  );
}

/** Header and footer are the site's own; the page body lives inside .ll (see local-landing.css). */
export function LocalLandingShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-white text-[#111827] flex flex-col justify-between overflow-x-clip">
      <Header sticky={false} />
      <div className="ll">
        <div className="ll-canvas">{children}</div>
      </div>
      <FooterSection />
    </main>
  );
}

export function Hero({
  eyebrow,
  line1,
  lead,
  accent,
  paragraph,
}: {
  eyebrow: string;
  line1: string;
  lead: string;
  accent: string;
  /** The paragraph as set in the design: one entry per line on desktop. */
  paragraph: string[];
}) {
  return (
    <section className="ll-hero">
      <div className="ll-stage">
        <p className="ll-eyebrow">{eyebrow}</p>
        <h1 className="ll-h1">
          <span className="ll-h1-line">{line1}</span>
          <span className="ll-h1-line">
            {lead} <span className="ll-grad">{accent}</span>
          </span>
        </h1>
        <p className="ll-lead">
          {paragraph.map((line, i) => (
            <Fragment key={line}>
              {i > 0 && <br />}
              {i > 0 && ' '}
              {line}
            </Fragment>
          ))}
        </p>
        <div className="ll-actions">
          <Link href="/book-a-call" className="ll-btn btn-cta border border-black">
            Book a Discovery Call
            <ArrowCircle />
          </Link>
          <Link href="/portfolio" className="ll-btn-plain">
            See our work
            <ArrowCircle flat />
          </Link>
        </div>
        <div className="ll-hero-contact">
          <a
            href={LAHORE_CONTACT.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="ll-contact-pill"
          >
            <WhatsAppBadgeIcon />
            <span>WhatsApp us</span>
          </a>
          <a href={LAHORE_CONTACT.telHref} className="ll-contact-link">
            <PhoneBadgeIcon />
            <span>{LAHORE_CONTACT.phone}</span>
          </a>
        </div>
      </div>
    </section>
  );
}

export function Chips({ items }: { items: { icon: string; label: string; color: string }[] }) {
  return (
    <section className="ll-chips" aria-label="Services at a glance">
      <div className="ll-stage">
        <ul className="ll-chip-grid">
          {items.map((chip) => (
            <li key={chip.label} className="ll-chip">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img(chip.icon)} alt="" width={25} height={25} />
              <span style={{ color: chip.color }}>{chip.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Intro({
  title,
  titleTop,
  copyTop,
  strong,
  body,
}: {
  title: ReactNode;
  titleTop: number;
  copyTop: number;
  strong: string;
  body: string;
}) {
  return (
    <section className="ll-intro" style={vars({ '--h2': titleTop, '--cp': copyTop })}>
      <div className="ll-stage">
        <h2 className="ll-h2">{title}</h2>
        <div className="ll-copy">
          <p className="ll-strong">{strong}</p>
          <p>{body}</p>
        </div>
      </div>
    </section>
  );
}

export interface ServiceRow {
  label: string;
  cover: string;
  best: Part[];
  color: string;
  /** Design values: gap above the text in the row, and the width the label wraps at. */
  top: number;
  labelWidth: number;
}

export function Services({
  title,
  titleTop,
  titleWidth,
  titleAngle,
  intro,
  height,
  col2,
  col3,
  rowHeight,
  rows,
  afterTop,
  afterWidth,
  after,
  afterColor,
}: {
  title: string;
  titleTop: number;
  titleWidth: number;
  titleAngle: number;
  intro: string;
  height: number;
  col2: number;
  col3: number;
  rowHeight: number;
  rows: ServiceRow[];
  afterTop: number;
  afterWidth: number;
  after: [Part[], string];
  afterColor: string;
}) {
  return (
    <section
      className="ll-services"
      style={vars({
        '--sh': height,
        '--st': titleTop,
        '--sw': titleWidth,
        '--ang': `${titleAngle}deg`,
        '--c2': col2,
        '--c3': col3,
        '--rh': rowHeight,
        '--at': afterTop,
        '--aw': afterWidth,
      })}
    >
      <div className="ll-stage">
        <h2 className="ll-h2-grad">{title}</h2>
        <p className="ll-copy">{intro}</p>
        <div className="ll-thead" aria-hidden="true">
          <span>Service</span>
          <span>What it covers</span>
          <span>Best for</span>
        </div>
      </div>
      <div className="ll-table">
        <div className="ll-rule" aria-hidden="true" />
        {rows.map((row) => (
          <div key={row.label} className="ll-row" style={{ background: row.color, ...vars({ '--pt': row.top, '--lw': row.labelWidth }) }}>
            <div className="ll-stage">
              <h3 className="ll-row-label">{row.label}</h3>
              <p className="ll-row-cover">{row.cover}</p>
              <p className="ll-row-best">
                <Rich parts={row.best} />
              </p>
            </div>
          </div>
        ))}
      </div>
      <p className="ll-after" style={{ color: afterColor }}>
        <span>
          <Rich parts={after[0]} />
        </span>
        <span>{after[1]}</span>
      </p>
    </section>
  );
}

export interface ProcessStep {
  title: string;
  text: string;
  /** Design values: top and height of the step's row, and the icon's box inside it. */
  top: number;
  height: number;
  icon: { src: string; x: number; y: number; w: number; h: number };
}

export function Process({
  title,
  textTop,
  text,
  note,
  steps,
}: {
  title: string;
  textTop: number;
  text: ReactNode;
  note: Part[];
  steps: ProcessStep[];
}) {
  return (
    <section className="ll-process">
      <div className="ll-stage">
        <h2 className="ll-process-title">{title}</h2>
        <p className="ll-process-text" style={vars({ '--pp': textTop })}>
          {text}
        </p>
        <div className="ll-steps-wrap">
          <ProcessRail />
          <ol className="ll-steps">
            {steps.map((step, i) => (
              <li
                key={step.title}
                className="ll-step"
                style={vars({
                  '--sy': step.top,
                  '--sh2': step.height,
                  '--ix': step.icon.x,
                  '--iy': step.icon.y,
                  '--iw': step.icon.w,
                  '--ih': step.icon.h,
                })}
              >
                <span className="ll-dot" aria-hidden="true" />
                <p className="ll-step-no">Step {i + 1}</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="ll-step-icon" src={img(step.icon.src)} alt="" />
                <h3 className="ll-step-title">{step.title}</h3>
                <p className="ll-step-text">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
        <p className="ll-process-note">
          <Rich parts={note} />
        </p>
      </div>
    </section>
  );
}

export function Why({ title, strong, body, closing }: { title: string; strong: string; body: string; closing: Part[] }) {
  return (
    <section className="ll-why">
      <div className="ll-stage">
        <h2 className="ll-h2">{title}</h2>
        <div className="ll-copy">
          <p className="ll-strong">{strong}</p>
          <p>{body}</p>
          <p>
            <Rich parts={closing} />
          </p>
        </div>
      </div>
    </section>
  );
}

export interface FaqItem {
  q: string;
  a: Part[];
}

export function Faq({
  title,
  titleTop,
  height,
  items,
  watermark,
}: {
  title: string;
  titleTop: number;
  height: number;
  items: FaqItem[];
  watermark: { src: string; x: number; y: number; size: number };
}) {
  return (
    <section className="ll-faq" style={vars({ '--fh': height, '--ft': titleTop })}>
      <div className="ll-stage">
        <h2 className="ll-h2">{title}</h2>
        <dl className="ll-faq-list">
          {items.map((item) => (
            <Fragment key={item.q}>
              <dt>{item.q}</dt>
              <dd>
                <Rich parts={item.a} />
              </dd>
            </Fragment>
          ))}
        </dl>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ll-watermark" src={img(watermark.src)} alt="" aria-hidden="true" style={vars({ '--wx': watermark.x, '--wy': watermark.y, '--ws': watermark.size })} />
      </div>
    </section>
  );
}

export function FourthDimension({ above, height, paragraphs }: { above: number; height: number; paragraphs: [string, string] }) {
  return (
    <section className="ll-fd" style={vars({ '--fdm': above, '--fdh': height })}>
      <div className="ll-stage">
        <FourthDimensionArt />
        <div className="ll-fd-copy">
          <h2 className="ll-fd-title">Built on Fourth Dimension™</h2>
          <p>{paragraphs[0]}</p>
          <p>{paragraphs[1]}</p>
        </div>
        <div className="ll-fd-actions">
          <Link href="/fourth-dimension-framework" className="ll-btn ll-btn-line btn-cta border">
            Learn more about Fourth Dimension™
          </Link>
          <Link href="/book-a-call" className="ll-btn-plain">
            Book a Discovery Call
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Cta({ lines, text }: { lines: string[]; text: string }) {
  return (
    <section className="ll-cta">
      <div className="ll-cta-bg" aria-hidden="true" />
      <div className="ll-stage">
        <h2 className="ll-cta-title">
          {lines.map((line, i) => (
            <Fragment key={line}>
              {i > 0 && <br />}
              {i > 0 && ' '}
              {line}
            </Fragment>
          ))}
        </h2>
        <p className="ll-cta-text">{text}</p>
        <Link href="/book-a-call" className="ll-btn btn-cta border border-black">
          Book a Discovery Call
          <ArrowCircle />
        </Link>
        <p className="ll-cta-contact">
          <span>{LAHORE_CONTACT.addressLine}</span>
          <span aria-hidden="true"> · </span>
          <a href={LAHORE_CONTACT.telHref}>{LAHORE_CONTACT.phone}</a>
          <span aria-hidden="true"> · </span>
          <a href={LAHORE_CONTACT.whatsappHref} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        </p>
      </div>
    </section>
  );
}
