import type { TestimonialRow } from '@/lib/publicData';

/** One client review as the landing-page slider shows it. */
export interface Review {
  quote: string;
  name: string;
  role: string;
  /** Photo of the person; the first letter of the name is shown when there is none (same as the homepage). */
  avatar: string | null;
  /** 1 to 5; stars past it are drawn dim. */
  rating: number;
  /** The client's logo beside the name; width and height are only used for its shape. */
  logo: { src: string; alt: string; width: number; height: number } | null;
}

/**
 * The homepage's built-in set (src/components/ClientTestimonialsSection.tsx). It is shown only when no
 * featured testimonial exists in the admin panel or the database can't be read, exactly like the homepage.
 */
export const BUILT_IN_REVIEWS: Review[] = [
  {
    quote:
      'Working with The Coral Room transformed how our brand shows up online. Clear process, sharp execution, and results we could measure.',
    name: 'Qasim Zaman Khan',
    role: 'COO, Namal Education Foundation',
    avatar: null,
    rating: 5,
    logo: { src: '/images/testimonials/namal.webp', alt: 'Namal Education Foundation', width: 48, height: 48 },
  },
  {
    quote:
      'They brought strategy and craft together. Our new identity feels premium, consistent, and built for growth across every touchpoint.',
    name: 'Umar Mumtaz',
    role: 'Managing Director, GoGrad',
    avatar: null,
    rating: 5,
    logo: { src: '/images/testimonials/gograd.webp', alt: 'GoGrad', width: 100, height: 36 },
  },
  {
    quote:
      'From discovery to delivery, the team made complex decisions simple. The work looks sharp and performs exactly how we needed.',
    name: 'Hamza Rehman',
    role: 'Marketing Lead, Urban',
    avatar: null,
    rating: 5,
    logo: null,
  },
  {
    quote:
      'The Coral Room redesigned our website and scaled our conversion rate by over 30%. Their Fourth Dimension framework gave us total clarity.',
    name: 'Sarah Jenkins',
    role: 'Creative Lead, Elovira',
    avatar: null,
    rating: 5,
    logo: { src: '/images/partners/elovira.webp', alt: 'Elovira', width: 80, height: 32 },
  },
  {
    quote:
      'Fast turnarounds, clean code, and zero fluff. They feel like a natural extension of our internal design and engineering team.',
    name: 'Marcus Vance',
    role: 'Director, Holix',
    avatar: null,
    rating: 5,
    logo: { src: '/images/partners/holix.webp', alt: 'Holix', width: 80, height: 32 },
  },
  {
    quote:
      'Our search visibility and lead quality doubled within three months of launching. Best digital investment we have made.',
    name: 'Zane Al-Mansoor',
    role: 'Founder, Ascent',
    avatar: null,
    rating: 5,
    logo: { src: '/images/partners/ascent.webp', alt: 'Ascent', width: 80, height: 32 },
  },
];

/** A testimonial saved in the admin panel, in the shape the slider needs (same defaults as the homepage). */
export function toReview(row: TestimonialRow): Review {
  return {
    quote: row.quote,
    name: row.name,
    role: row.role,
    avatar: row.avatar || null,
    rating: typeof row.rating === 'number' ? Math.min(5, Math.max(0, Math.round(row.rating))) : 5,
    logo: row.logo
      ? { src: row.logo, alt: row.name, width: row.logoWidth || 80, height: row.logoHeight || 32 }
      : null,
  };
}

/** The reviews the page shows: the admin's featured testimonials, or the built-in set when there are none. */
export function reviewsFromRows(rows: TestimonialRow[]): Review[] {
  return rows.length > 0 ? rows.map(toReview) : BUILT_IN_REVIEWS;
}

/** Square-ish logos get the tall slot in the design, wide wordmarks the short one. */
export function isWideLogo(logo: { width: number; height: number }): boolean {
  return logo.width / logo.height >= 2;
}
