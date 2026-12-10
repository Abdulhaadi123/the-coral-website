/*
 * Every way an automated post is created, changed, approved or rejected goes through here, so the
 * rules are enforced in one place:
 *   - the connector never deletes. It never changes a post that is live or was written by a person,
 *     with one exception: the cover image of a live post (setCoverFromClaude), which goes live at once;
 *   - with approval on, nothing it sends is scheduled or published without a person approving it,
 *     including changes it makes to a post that was already approved;
 *   - a post waiting for review has no schedule, so it cannot go live;
 *   - approval applies to exactly the version the reviewer saw;
 *   - pictures never hold a post up: a cover sent as a link, as the picture itself or as SVG is
 *     stored by the website, and a post that arrives without one gets the default cover.
 */
import { Prisma, type BlogPost } from '@prisma/client';
import prisma from '@/lib/db';
import { clampToNow, revalidateBlog, visibleNowWhere } from '@/lib/blogPublishing';
import { findArticleImages, prepareIncomingArticle } from '@/lib/blogHtml';
import { summarizeSchema, type SchemaSummary } from '@/lib/blogSchema';
import { HELD_REVIEW_STATES, parseZonedDateTime, postStatus, type PostStatus, type PublishAction } from '@/lib/blogRules';
import { parseIncomingPost, type IncomingFields } from './postInput';
import { getAutomationSettings, type AutomationSettings } from './settings';
import { claudeWritesInLastDay, logAutomation } from './log';
import { importArticleImages } from './articleImages';
import { ImageError, importCoverImage } from './coverImage';
import { builtInCover } from './defaultCover';
import { postPublicUrl, postReviewUrl } from './urls';

export class AutomationError extends Error {
  constructor(
    message: string,
    public status: number = 400,
    public code: string = 'invalid_request'
  ) {
    super(message);
    this.name = 'AutomationError';
  }
}

export interface ClaudeActor {
  clientId: string;
  /** The connected app's name, for the audit trail. */
  name: string;
}

const MINUTE = 60_000;
/** A schedule further out than this is almost certainly a wrong year. */
const MAX_AHEAD_MS = 400 * 24 * 60 * MINUTE;

const REAPPROVAL_NOTE = 'Changed after it was approved, so it needs approval again.';

type StateData = Pick<
  Prisma.BlogPostUncheckedCreateInput,
  'published' | 'scheduledAt' | 'publishedAt' | 'reviewStatus' | 'requestedAction' | 'requestedAt' | 'reviewNote' | 'reviewedBy' | 'reviewedAt'
>;

const NO_REVIEW = { requestedAction: '', requestedAt: null, reviewNote: '', reviewedBy: '', reviewedAt: null };

/** Where a post sent by the connector ends up, given what it asked for and the switches. */
function decideState(
  action: PublishAction,
  publishAt: Date | null,
  settings: AutomationSettings,
  now: Date = new Date()
): StateData {
  if (action === 'draft') {
    return { published: false, scheduledAt: null, publishedAt: now, reviewStatus: 'none', ...NO_REVIEW };
  }
  if (settings.requireApproval) {
    return {
      published: false,
      scheduledAt: null,
      publishedAt: publishAt ?? now,
      reviewStatus: 'pending',
      requestedAction: action,
      requestedAt: publishAt,
      reviewNote: '',
      reviewedBy: '',
      reviewedAt: null,
    };
  }
  if (action === 'publish') {
    return { published: true, scheduledAt: null, publishedAt: now, reviewStatus: 'none', ...NO_REVIEW };
  }
  return { published: false, scheduledAt: publishAt, publishedAt: publishAt!, reviewStatus: 'none', ...NO_REVIEW };
}

function readSchedule(value: unknown): Date {
  const parsed = parseZonedDateTime(value);
  if (!parsed.ok) throw new AutomationError(parsed.error);
  const ahead = parsed.date.getTime() - Date.now();
  if (ahead < MINUTE) {
    throw new AutomationError(
      `publishAt ${parsed.date.toISOString()} is not in the future (it is now ${new Date().toISOString()}). Send a later time, or use action "publish".`,
      400,
      'time_passed'
    );
  }
  if (ahead > MAX_AHEAD_MS) throw new AutomationError('publishAt is more than a year away. Check the year.');
  return parsed.date;
}

function readAction(value: unknown): PublishAction | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (value === 'draft' || value === 'publish' || value === 'schedule') return value;
  throw new AutomationError('action must be "draft", "publish" or "schedule".');
}

const isUniqueViolation = (err: unknown) => err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

async function slugTaken(slug: string, exceptId?: string): Promise<{ id: string } | null> {
  const found = await prisma.blogPost.findUnique({ where: { slug }, select: { id: true } });
  return found && found.id !== exceptId ? found : null;
}

export const blogCategories = () => prisma.category.findMany({ where: { type: 'blog' }, select: { name: true } });

/** Uses the blog category's own spelling; an unknown one is kept but reported. */
export async function matchCategory(
  category: string | undefined,
  warnings: string[],
  known?: { name: string }[]
): Promise<string | undefined> {
  if (!category) return category;
  const categories = known ?? (await blogCategories());
  const match = categories.find((c) => c.name.toLowerCase() === category.toLowerCase());
  if (match) return match.name;
  if (categories.length) {
    warnings.push(`"${category}" is not one of the blog categories (${categories.map((c) => c.name).join(', ')}).`);
  }
  return category;
}

async function refreshPublicPages(slugs: string[]) {
  try {
    await revalidateBlog(slugs);
  } catch (err) {
    console.error('[automation] could not refresh the public pages:', err);
  }
}

/** Every name a cover may be sent under. Each accepts a link, a data: address, SVG markup or base64. */
const COVER_FIELDS = ['coverImageUrl', 'coverImageBase64', 'coverImageSvg', 'coverImage'] as const;

/** The cover the caller sent, if any, whichever way it was sent. */
function readCover(raw: Record<string, unknown>): string {
  const sent = COVER_FIELDS.filter((key) => raw[key] !== undefined && raw[key] !== null && raw[key] !== '');
  if (sent.length > 1) throw new AutomationError(`Send only one cover field. These were all sent: ${sent.join(', ')}.`);
  if (!sent.length) return '';
  const value = raw[sent[0]];
  if (typeof value !== 'string') throw new AutomationError(`${sent[0]} must be text.`);
  return value.trim();
}

/** Stores a cover. A cover that cannot be used stops the whole request, so nothing is half-saved. */
async function takeCover(input: string, slug: string, warnings: string[]): Promise<string> {
  try {
    const cover = await importCoverImage(input, slug);
    warnings.push(...cover.warnings);
    return cover.url;
  } catch (err) {
    if (!(err instanceof ImageError)) throw err;
    throw new AutomationError(
      `The cover image could not be used: ${err.message} Nothing was saved. Send another cover, or leave it out and the default cover is used.`,
      400,
      'bad_cover'
    );
  }
}

/**
 * Pictures inside the article (links, data: addresses, inline SVG) become the website's own
 * copies. Runs after everything else about the request is known to be acceptable, like the cover.
 */
async function takeArticlePictures(raw: Record<string, unknown>, slug: string, warnings: string[]): Promise<string | undefined> {
  const html = raw.contentHtml;
  if (typeof html !== 'string' || !findArticleImages(html).length) return undefined;
  try {
    return prepareIncomingArticle(await importArticleImages(html, slug, warnings));
  } catch (err) {
    if (!(err instanceof ImageError)) throw err;
    throw new AutomationError(
      `A picture in the article could not be used. ${err.message} Nothing was saved. Fix or remove that picture and send the article again.`,
      400,
      'bad_picture'
    );
  }
}

/** The cover a post falls back on: the one set in the admin, otherwise the website's built-in one. */
const fallbackCover = async (settings: AutomationSettings) => settings.defaultCover || (await builtInCover());

export interface SubmissionResult {
  id: string;
  slug: string;
  status: PostStatus;
  /** When it is scheduled, or when it asked to be. */
  publishAt: string | null;
  hasCoverImage: boolean;
  /**
   * The structured data (JSON-LD) the post's page carries. "automatic" is added by the website
   * itself and follows the post; "custom" is the schema sent with (or saved on) the post.
   */
  structuredData: SchemaSummary;
  reviewUrl: string;
  publicUrl: string | null;
  message: string;
  warnings: string[];
}

function describe(post: BlogPost, warnings: string[]): SubmissionResult {
  const status = postStatus(post);
  const publishAt = post.scheduledAt ?? post.requestedAt;
  const messages: Record<PostStatus, string> = {
    live: 'Published. It is live on the website now.',
    scheduled: `Scheduled. The website will publish it by itself at ${post.scheduledAt?.toISOString()}.`,
    pending: 'Waiting for review. It is NOT published or scheduled yet. A person has to approve it in the website admin.',
    draft: 'Saved as a draft. It is not published or scheduled.',
    rejected: 'Rejected by a reviewer. It is not published.',
    paused: 'Paused because automation was switched off. It is not scheduled.',
  };
  const structuredData = summarizeSchema(post.schemaJson);
  const schemaNote = `Structured data on its page: ${
    [...structuredData.automatic.map((type) => `${type} (added by the website, always up to date)`), ...structuredData.custom].join(', ') || 'none'
  }.`;
  return {
    id: post.id,
    slug: post.slug,
    status,
    publishAt: publishAt ? publishAt.toISOString() : null,
    hasCoverImage: Boolean(post.image),
    structuredData,
    reviewUrl: postReviewUrl(post.id),
    publicUrl: status === 'live' ? postPublicUrl(post.slug) : null,
    message: `${messages[status]} ${schemaNote}`,
    warnings,
  };
}

async function assertWithinDailyLimit(settings: AutomationSettings) {
  const used = await claudeWritesInLastDay();
  if (used >= settings.dailyLimit) {
    throw new AutomationError(
      `The daily limit of ${settings.dailyLimit} posts created or changed in 24 hours has been reached. Try again later, or ask a Super Admin to raise it.`,
      429,
      'daily_limit'
    );
  }
}

async function assertEnabled(): Promise<AutomationSettings> {
  const settings = await getAutomationSettings();
  if (!settings.enabled) {
    throw new AutomationError(
      'Blog automation is switched off on the website. Nothing was changed. A Super Admin can switch it on under Admin > Blog Posts > Automation.',
      403,
      'automation_off'
    );
  }
  return settings;
}

export async function createFromClaude(raw: Record<string, unknown>, actor: ClaudeActor): Promise<SubmissionResult> {
  const settings = await assertEnabled();
  await assertWithinDailyLimit(settings);

  const parsed = parseIncomingPost(raw, 'create');
  if (!parsed.ok) throw new AutomationError(parsed.errors.join(' '));
  const fields = parsed.fields as Required<Pick<IncomingFields, 'title' | 'slug' | 'description' | 'contentHtml'>> & IncomingFields;
  const warnings = [...parsed.warnings];
  const coverInput = readCover(raw);

  const action = readAction(raw.action) ?? (raw.publishAt ? 'schedule' : 'draft');
  if (action !== 'schedule' && raw.publishAt) {
    throw new AutomationError('Send publishAt only with action "schedule".');
  }
  const publishAt = action === 'schedule' ? readSchedule(raw.publishAt) : null;

  const existing = await slugTaken(fields.slug);
  if (existing) {
    throw new AutomationError(
      `A post with the slug "${fields.slug}" already exists (id ${existing.id}). Update that post if it is yours, or choose another slug.`,
      409,
      'slug_taken'
    );
  }

  const category = (await matchCategory(fields.category, warnings)) ?? '';
  // Pictures are stored last, once everything else about the request is known to be acceptable.
  fields.contentHtml = (await takeArticlePictures(raw, fields.slug, warnings)) ?? fields.contentHtml;
  const image = coverInput ? await takeCover(coverInput, fields.slug, warnings) : await fallbackCover(settings);

  let post: BlogPost;
  try {
    post = await prisma.blogPost.create({
      data: {
        title: fields.title,
        slug: fields.slug,
        subtitle: fields.subtitle ?? '',
        description: fields.description,
        badge: fields.badge || category,
        category,
        image,
        contentHtml: fields.contentHtml,
        metaTitle: fields.metaTitle ?? '',
        metaDescription: fields.metaDescription ?? '',
        focusKeyword: fields.focusKeyword ?? '',
        schemaJson: fields.schemaJson ?? '',
        source: 'claude',
        automationClientId: actor.clientId,
        ...decideState(action, publishAt, settings),
      },
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new AutomationError(`The slug "${fields.slug}" was just taken. Choose another.`, 409, 'slug_taken');
    throw err;
  }

  if (post.published || post.scheduledAt) await refreshPublicPages([post.slug]);
  const result = describe(post, warnings);
  await logAutomation({
    actorType: 'claude',
    actor: actor.name,
    action: 'create_post',
    postId: post.id,
    postSlug: post.slug,
    detail: `Asked to ${action}; result: ${result.status}.${coverInput ? ' Sent its own cover image.' : ''}${
      fields.schemaJson ? ` Structured data: ${result.structuredData.custom.join(', ')}.` : ''
    }`,
  });
  return result;
}

async function findByIdOrSlug(ref: { id?: unknown; slug?: unknown }): Promise<BlogPost> {
  const id = typeof ref.id === 'string' ? ref.id.trim() : '';
  const slug = typeof ref.slug === 'string' ? ref.slug.trim().toLowerCase() : '';
  if (!id && !slug) throw new AutomationError('Send the post id (or slug).');
  const post = await prisma.blogPost.findUnique({ where: id ? { id } : { slug } });
  if (!post) throw new AutomationError('No post was found with that id or slug.', 404, 'not_found');
  return post;
}

export async function updateFromClaude(raw: Record<string, unknown>, actor: ClaudeActor): Promise<SubmissionResult> {
  const settings = await assertEnabled();
  await assertWithinDailyLimit(settings);

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!id) throw new AutomationError('Send the id of the post to update.');
  const post = await findByIdOrSlug({ id });
  if (post.source !== 'claude') {
    throw new AutomationError('This post was not created through the connector, so it cannot be changed here.', 403, 'not_yours');
  }
  const current = postStatus(post);
  if (current === 'live') {
    throw new AutomationError(
      'This post is live. The connector cannot change live posts; a person can edit it in the website admin.',
      403,
      'post_is_live'
    );
  }

  if (post.connectorLocked) {
    throw new AutomationError(
      'A person took this post offline on the website, so the connector cannot change it any more.',
      403,
      'taken_offline'
    );
  }

  const parsed = parseIncomingPost(raw, 'update');
  if (!parsed.ok) throw new AutomationError(parsed.errors.join(' '));
  const fields = { ...parsed.fields };
  const warnings = [...parsed.warnings];
  const coverInput = readCover(raw);
  if (fields.category !== undefined) fields.category = (await matchCategory(fields.category, warnings)) ?? '';

  if (fields.slug && (await slugTaken(fields.slug, post.id))) {
    throw new AutomationError(`The slug "${fields.slug}" is used by another post.`, 409, 'slug_taken');
  }

  // What the post wants to be: what was sent now, otherwise what it already asked for.
  const standing: PublishAction =
    current === 'scheduled' ? 'schedule' : current === 'draft' ? 'draft' : ((post.requestedAction || 'draft') as PublishAction);
  const action = readAction(raw.action) ?? (raw.publishAt ? 'schedule' : standing);
  if (action !== 'schedule' && raw.publishAt) throw new AutomationError('Send publishAt only with action "schedule".');

  let publishAt: Date | null = null;
  if (action === 'schedule') {
    if (raw.publishAt) publishAt = readSchedule(raw.publishAt);
    else {
      const kept = post.scheduledAt ?? post.requestedAt;
      if (!kept) throw new AutomationError('Send publishAt to schedule this post.');
      publishAt = readSchedule(kept.toISOString());
    }
  }

  const changed = Object.keys(fields).some((k) => fields[k as keyof IncomingFields] !== (post as never)[k]);
  const timingChanged = raw.action !== undefined || raw.publishAt !== undefined;
  if (!changed && !timingChanged && !coverInput) {
    throw new AutomationError('Nothing to change: send at least one new value.');
  }

  // Pictures are stored last, once everything else about the request is known to be acceptable.
  const slugForFiles = fields.slug ?? post.slug;
  if (fields.contentHtml !== undefined) {
    fields.contentHtml = (await takeArticlePictures(raw, slugForFiles, warnings)) ?? fields.contentHtml;
  }
  const image = coverInput ? await takeCover(coverInput, slugForFiles, warnings) : post.image || (await fallbackCover(settings));
  const state = decideState(action, publishAt, settings);
  if (state.reviewStatus === 'pending' && post.reviewStatus === 'approved' && !state.reviewNote) {
    state.reviewNote = REAPPROVAL_NOTE;
  }

  // Guarded write: if anyone (or the scheduler) touched the post since it was read, nothing changes.
  const written = await prisma.blogPost.updateMany({
    where: {
      id: post.id,
      source: 'claude',
      published: false,
      connectorLocked: false,
      updatedAt: post.updatedAt,
      OR: [{ scheduledAt: null }, { scheduledAt: { gt: new Date() } }],
    },
    data: { ...fields, image, ...state },
  });
  if (written.count === 0) {
    throw new AutomationError('The post changed while you were editing it. Read it again, then retry.', 409, 'conflict');
  }

  const updated = await prisma.blogPost.findUniqueOrThrow({ where: { id: post.id } });
  if (updated.published || updated.scheduledAt) await refreshPublicPages([post.slug, updated.slug]);
  const result = describe(updated, warnings);
  await logAutomation({
    actorType: 'claude',
    actor: actor.name,
    action: 'update_post',
    postId: updated.id,
    postSlug: updated.slug,
    detail: `Changed ${[...Object.keys(fields), ...(coverInput ? ['cover image'] : [])].join(', ') || 'timing'}; result: ${result.status}.`,
  });
  return result;
}

export interface CoverResult {
  id: string;
  slug: string;
  publicUrl: string;
  coverImageUrl: string;
  /** What the post showed before; send it as coverImageUrl to put it back. */
  previousCoverImageUrl: string;
  message: string;
  warnings: string[];
}

/**
 * The one change allowed on a live post: its cover image, whoever wrote it. Nothing else about the
 * post is touched. A post a person took offline stays locked, even after it is published again.
 */
export async function setCoverFromClaude(raw: Record<string, unknown>, actor: ClaudeActor): Promise<CoverResult> {
  const settings = await assertEnabled();
  await assertWithinDailyLimit(settings);

  const post = await findByIdOrSlug(raw);
  if (postStatus(post) !== 'live') {
    throw new AutomationError(
      'This tool only changes the cover of a live post. For your own post that is not live yet, use update_blog_post.',
      403,
      'post_not_live'
    );
  }
  if (post.connectorLocked) {
    throw new AutomationError(
      'A person took this post offline on the website, so the connector cannot change it any more.',
      403,
      'taken_offline'
    );
  }
  const coverInput = readCover(raw);
  if (!coverInput) throw new AutomationError('Send the new cover as coverImageUrl, coverImageBase64 or coverImageSvg.');

  const warnings: string[] = [];
  const image = await takeCover(coverInput, post.slug, warnings);

  // Guarded write: if anyone touched the post since it was read, nothing changes.
  const written = await prisma.blogPost.updateMany({
    where: { id: post.id, connectorLocked: false, updatedAt: post.updatedAt, ...visibleNowWhere() },
    data: { image },
  });
  if (written.count === 0) {
    throw new AutomationError('The post changed while you were editing it. Read it again, then retry.', 409, 'conflict');
  }

  await refreshPublicPages([post.slug]);
  await logAutomation({
    actorType: 'claude',
    actor: actor.name,
    action: 'update_cover',
    postId: post.id,
    postSlug: post.slug,
    detail: `Changed the cover of a live post. Previous cover: ${post.image || 'none'}`,
  });
  return {
    id: post.id,
    slug: post.slug,
    publicUrl: postPublicUrl(post.slug),
    coverImageUrl: image,
    previousCoverImageUrl: post.image,
    message: 'The new cover is live on the website now.',
    warnings,
  };
}

export interface ListQuery {
  status?: unknown;
  search?: unknown;
  limit?: unknown;
  offset?: unknown;
}

const STATUSES: readonly string[] = ['live', 'scheduled', 'pending', 'rejected', 'paused', 'draft'];

export async function listPostsForClaude(query: ListQuery) {
  await assertEnabled();
  const status = typeof query.status === 'string' && query.status !== 'all' ? query.status : '';
  if (status && !STATUSES.includes(status)) {
    throw new AutomationError(`status must be one of: all, ${STATUSES.join(', ')}.`);
  }
  const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';
  const limit = Math.min(Math.max(Math.trunc(Number(query.limit)) || 50, 1), 100);
  const offset = Math.max(Math.trunc(Number(query.offset)) || 0, 0);

  const rows = await prisma.blogPost.findMany({
    orderBy: [{ publishedAt: 'desc' }],
    select: {
      id: true, slug: true, title: true, category: true, focusKeyword: true, source: true,
      published: true, scheduledAt: true, reviewStatus: true, requestedAt: true, publishedAt: true, reviewNote: true,
    },
  });

  const matches = rows
    .map((row) => ({ row, status: postStatus(row) }))
    .filter((m) => !status || m.status === status)
    .filter((m) => !search || [m.row.title, m.row.slug, m.row.focusKeyword].some((v) => v.toLowerCase().includes(search)));

  return {
    total: matches.length,
    offset,
    posts: matches.slice(offset, offset + limit).map(({ row, status: s }) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      category: row.category,
      focusKeyword: row.focusKeyword,
      status: s,
      createdByConnector: row.source === 'claude',
      publishDate: s === 'live' ? row.publishedAt.toISOString() : (row.scheduledAt ?? row.requestedAt)?.toISOString() ?? null,
      publicUrl: s === 'live' ? postPublicUrl(row.slug) : null,
      ...(row.source === 'claude' && row.reviewNote ? { reviewNote: row.reviewNote } : {}),
    })),
  };
}

export async function getPostForClaude(ref: { id?: unknown; slug?: unknown }) {
  await assertEnabled();
  const post = await findByIdOrSlug(ref);
  const status = postStatus(post);
  const own = post.source === 'claude';
  const base = {
    id: post.id,
    slug: post.slug,
    title: post.title,
    category: post.category,
    status,
    createdByConnector: own,
    publicUrl: status === 'live' ? postPublicUrl(post.slug) : null,
  };
  // Unpublished work written by people stays private; live posts are public anyway.
  if (!own && status !== 'live') {
    return { ...base, note: 'Written in the website admin and not published yet, so its content is not shared.' };
  }
  return {
    ...base,
    subtitle: post.subtitle,
    description: post.description,
    badge: post.badge,
    metaTitle: post.metaTitle,
    metaDescription: post.metaDescription,
    focusKeyword: post.focusKeyword,
    contentHtml: post.contentHtml,
    schema: post.schemaJson ? JSON.parse(post.schemaJson) : [],
    hasCoverImage: Boolean(post.image),
    publishAt: (post.scheduledAt ?? post.requestedAt)?.toISOString() ?? null,
    ...(own ? { reviewNote: post.reviewNote, reviewUrl: postReviewUrl(post.id) } : {}),
  };
}

/* ── Review by a person ───────────────────────────────────────────────────── */

async function postForReview(id: string, version: unknown, allowed: readonly string[]): Promise<BlogPost> {
  const post = await prisma.blogPost.findUnique({ where: { id } });
  if (!post) throw new AutomationError('Post not found.', 404, 'not_found');
  if (!allowed.includes(post.reviewStatus)) {
    throw new AutomationError('This post is not waiting for review any more. Reload the page.', 409, 'not_waiting');
  }
  if (typeof version !== 'string' || version !== post.updatedAt.toISOString()) {
    throw new AutomationError(
      'This post was changed after you opened it. Reload it and check the new version before deciding.',
      409,
      'stale_version'
    );
  }
  return post;
}

async function writeReview(post: BlogPost, data: Prisma.BlogPostUpdateManyMutationInput): Promise<BlogPost> {
  const written = await prisma.blogPost.updateMany({
    where: { id: post.id, updatedAt: post.updatedAt, reviewStatus: post.reviewStatus },
    data,
  });
  if (written.count === 0) {
    throw new AutomationError('This post was changed while you were deciding. Reload it and check again.', 409, 'stale_version');
  }
  return prisma.blogPost.findUniqueOrThrow({ where: { id: post.id } });
}

export interface ApproveInput {
  /** "requested" (default) does what was asked for; the others override it. */
  mode?: unknown;
  scheduledAt?: unknown;
  /** The post's updatedAt as the reviewer saw it. */
  version?: unknown;
}

export async function approvePost(id: string, input: ApproveInput, adminName: string): Promise<BlogPost> {
  const post = await postForReview(id, input.version, HELD_REVIEW_STATES);
  // A post that somehow has no cover (older ones) gets the default cover rather than being stuck.
  const image = post.image || (await fallbackCover(await getAutomationSettings()));

  const mode = input.mode ?? 'requested';
  if (mode !== 'requested' && mode !== 'publish' && mode !== 'schedule') {
    throw new AutomationError('mode must be "requested", "publish" or "schedule".');
  }
  const action = mode === 'requested' ? post.requestedAction || 'publish' : mode;

  let when: Date | null = null;
  if (action === 'schedule') {
    const wanted = mode === 'schedule' ? new Date(String(input.scheduledAt)) : post.requestedAt;
    if (!wanted || Number.isNaN(wanted.getTime()) || wanted.getTime() < Date.now() + 30_000) {
      throw new AutomationError(
        mode === 'schedule'
          ? 'Choose a date and time in the future.'
          : 'The requested publish time has already passed. Choose a new time, or publish now.',
        400,
        'time_passed'
      );
    }
    when = wanted;
  }

  const updated = await writeReview(post, {
    image,
    published: action === 'publish',
    scheduledAt: when,
    publishedAt: when ?? clampToNow(new Date()),
    reviewStatus: 'approved',
    reviewedBy: adminName,
    reviewedAt: new Date(),
    requestedAction: '',
    requestedAt: null,
    reviewNote: '',
  });

  await refreshPublicPages([updated.slug]);
  await logAutomation({
    actorType: 'admin',
    actor: adminName,
    action: 'approve_post',
    postId: updated.id,
    postSlug: updated.slug,
    detail: when ? `Scheduled for ${when.toISOString()}.` : 'Published now.',
  });
  return updated;
}

export async function rejectPost(id: string, input: { note?: unknown; version?: unknown }, adminName: string): Promise<BlogPost> {
  const post = await postForReview(id, input.version, ['pending', 'paused']);
  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 600) : '';
  const updated = await writeReview(post, {
    published: false,
    scheduledAt: null,
    reviewStatus: 'rejected',
    reviewNote: note,
    reviewedBy: adminName,
    reviewedAt: new Date(),
  });
  await logAutomation({
    actorType: 'admin',
    actor: adminName,
    action: 'reject_post',
    postId: updated.id,
    postSlug: updated.slug,
    detail: note || 'No reason given.',
  });
  return updated;
}
