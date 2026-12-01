/*
 * Blog rules shared by the server and the admin UI (no Node or Prisma imports here).
 */

export type PostStatus = 'live' | 'scheduled' | 'pending' | 'rejected' | 'paused' | 'draft';
export type ReviewStatus = 'none' | 'pending' | 'approved' | 'rejected' | 'paused';
export type PostSource = 'manual' | 'claude' | 'import';
export type PublishAction = 'draft' | 'publish' | 'schedule';

/** Review states that only the review actions (approve / reject) may take a post out of. */
export const HELD_REVIEW_STATES: readonly string[] = ['pending', 'rejected', 'paused'];

export const FIELD_LIMITS = {
  title: 200,
  slug: 120,
  subtitle: 300,
  description: 500,
  badge: 60,
  category: 60,
  metaTitle: 200,
  metaDescription: 320,
  focusKeyword: 120,
  contentHtml: 200_000,
  reviewNote: 600,
} as const;

/** What search results usually show before cutting text off. Advice only, never enforced. */
export const SEO_RECOMMENDED = { metaTitle: 60, metaDescription: 160 } as const;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(value: string, maxLength: number = FIELD_LIMITS.slug): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

/**
 * A publish time sent by a program. It must name its time zone: "2026-12-05T10:00:00" would be
 * read as server time (UTC) and go live five hours away from what was meant.
 */
export function parseZonedDateTime(value: unknown): { ok: true; date: Date } | { ok: false; error: string } {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
    return {
      ok: false,
      error: 'publishAt must be an ISO 8601 date and time with a time zone, for example 2026-12-05T10:00:00+05:00.',
    };
  }
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return { ok: false, error: 'publishAt is not a real date.' };
  return { ok: true, date };
}

interface StatusFields {
  published: boolean;
  scheduledAt?: Date | string | null;
  reviewStatus?: string | null;
}

/** The one word that describes where a post is right now. */
export function postStatus(post: StatusFields, now: number = Date.now()): PostStatus {
  if (post.reviewStatus === 'pending') return 'pending';
  if (post.reviewStatus === 'rejected') return 'rejected';
  if (post.reviewStatus === 'paused') return 'paused';
  if (post.published) return 'live';
  if (post.scheduledAt) return new Date(post.scheduledAt).getTime() <= now ? 'live' : 'scheduled';
  return 'draft';
}
