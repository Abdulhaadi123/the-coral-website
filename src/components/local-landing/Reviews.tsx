'use client';

import { Fragment, useState } from 'react';
import { img, vars } from './ui';

export interface Review {
  quote: string;
  name: string;
  role: string;
  /** Design values for the client's logo beside the name (x/y/w/h) and the divider before it (sep). */
  logo?: { src: string; alt: string; x: number; y: number; w: number; h: number; sep: number };
}

const BADGES = [
  { label: 'Professional Partner', icon: 'logo-webflow.webp', alt: 'Webflow', bx: 314, bw: 267, lx: 11, ly: -5, lw: 84, lh: 42, dx: 107, tx: 120 },
  { label: 'Gold Partner', icon: 'meta.svg', alt: 'Meta', bx: 609, bw: 155, lx: 11, ly: 4, lw: 24, lh: 24, dx: 47, tx: 60 },
  { label: 'Partner', icon: 'google.svg', alt: 'Google', bx: 792, bw: 147, lx: 12, ly: 8, lw: 45, lh: 15, dx: 70, tx: 83 },
];

export function Reviews({ title, intro, items }: { title: string; intro: string[]; items: Review[] }) {
  const [index, setIndex] = useState(0);
  // Desktop shows two and a half cards at a time and moves one card per click.
  const last = Math.max(0, items.length - 2);

  return (
    <section className="ll-reviews" aria-labelledby="ll-reviews-title">
      <div className="ll-stage">
        <h2 className="ll-reviews-title" id="ll-reviews-title">
          {title}
        </h2>
        <p className="ll-reviews-intro">
          {intro.map((line, i) => (
            <Fragment key={line}>
              {i > 0 && <br />}
              {i > 0 && ' '}
              {line}
            </Fragment>
          ))}
        </p>

        <div className="ll-slider">
          <div className="ll-track" style={vars({ '--i': index })}>
            {items.map((review) => (
              <figure key={review.name} className="ll-card">
                <div className="ll-stars" role="img" aria-label="Rated 5 out of 5">
                  {[0, 1, 2, 3, 4].map((n) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={n} src={img('star.svg')} alt="" width={20} height={18} />
                  ))}
                </div>
                <blockquote className="ll-quote">{review.quote}</blockquote>
                <figcaption className="ll-person">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="ll-avatar" src={img('client-avatar.webp')} alt="" width={55} height={55} />
                  <span className="ll-name-box">
                    <span className="ll-name" style={{ display: 'block' }}>
                      {review.name}
                    </span>
                    <span className="ll-role" style={{ display: 'block' }}>
                      {review.role}
                    </span>
                  </span>
                  {review.logo && (
                    <>
                      <i className="ll-sep" aria-hidden="true" style={vars({ '--sx': review.logo.sep })} />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        className="ll-logo"
                        src={img(review.logo.src)}
                        alt={review.logo.alt}
                        style={vars({ '--lx': review.logo.x, '--ly': review.logo.y, '--lw': review.logo.w, '--lh': review.logo.h })}
                      />
                    </>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>

        <div className="ll-controls">
          <div className="ll-dots" aria-hidden="true">
            {Array.from({ length: last + 1 }, (_, n) => (
              <i key={n} className={n === index ? 'is-on' : undefined} />
            ))}
          </div>
          <div className="ll-arrows">
            <button type="button" aria-label="Previous testimonial" disabled={index === 0} onClick={() => setIndex((i) => Math.max(0, i - 1))}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img('arrow-left.svg')} alt="" />
            </button>
            <button type="button" aria-label="Next testimonial" disabled={index >= last} onClick={() => setIndex((i) => Math.min(last, i + 1))}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img('arrow-right.svg')} alt="" />
            </button>
          </div>
        </div>

        <div className="ll-badges">
          <span className="ll-badges-label">Certification Partner</span>
          {BADGES.map((b) => (
            <span
              key={b.label}
              className="ll-badge"
              style={vars({ '--bx': b.bx, '--bw': b.bw, '--lx': b.lx, '--ly': b.ly, '--lw': b.lw, '--lh': b.lh, '--dx': b.dx, '--tx': b.tx })}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img(b.icon)} alt={b.alt} />
              <i aria-hidden="true" />
              <span>{b.label}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
