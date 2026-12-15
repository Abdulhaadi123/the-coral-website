import { Fragment, type ReactNode } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import FooterSection from '@/components/FooterSection';
import { FourthDimensionArt } from './FourthDimensionArt';
import { ProcessRail } from './ProcessRail';
import { ArrowCircle, Rich, img, vars, type Part } from './ui';
import './local-landing.css';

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
      </div>
    </section>
  );
}
