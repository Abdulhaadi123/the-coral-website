'use client';

import { Fragment, useState } from 'react';
import Image from 'next/image';
import { viaCdn } from '@/lib/assets';
import { isWideLogo, type Review } from './reviewData';
import { img, vars } from './ui';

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
            {items.map((review, n) => (
              <figure key={`${review.name}-${n}`} className="ll-card">
                <div className="ll-stars" role="img" aria-label={`Rated ${review.rating} out of 5`}>
                  {[0, 1, 2, 3, 4].map((star) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={star} className={star < review.rating ? undefined : 'll-star-off'} src={img('star.svg')} alt="" width={20} height={18} />
                  ))}
                </div>
                <blockquote className="ll-quote">{review.quote}</blockquote>
                <figcaption className="ll-person">
                  {review.avatar ? (
                    <Image className="ll-avatar" src={viaCdn(review.avatar)} alt="" width={55} height={55} sizes="55px" />
                  ) : (
                    <span className="ll-avatar ll-avatar-initial" aria-hidden="true">
                      {review.name.charAt(0)}
                    </span>
                  )}
                  <span className="ll-name-box">
                    <span className="ll-name">{review.name}</span>
                    <span className="ll-role">{review.role}</span>
                  </span>
                  {review.logo && (
                    <span className="ll-brand">
                      <i className="ll-sep" aria-hidden="true" />
                      <Image
                        className={isWideLogo(review.logo) ? 'll-logo ll-logo-wide' : 'll-logo ll-logo-sq'}
                        src={viaCdn(review.logo.src)}
                        alt={review.logo.alt}
                        width={review.logo.width}
                        height={review.logo.height}
                      />
                    </span>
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
