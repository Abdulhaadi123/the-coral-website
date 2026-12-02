/*
 * Loading a batch of articles from a JSON file (Admin > Blog Posts > Automation). Nothing from a
 * file goes live by itself: posts that ask to be published or scheduled wait in the review queue.
 */
import { Prisma } from '@prisma/client';
import prisma from '@/lib/db';
import { parseZonedDateTime, type PublishAction } from '@/lib/blogRules';
import { parseIncomingPost, type IncomingFields } from './postInput';
import { AutomationError, blogCategories, matchCategory } from './posts';
import { getAutomationSettings } from './settings';
import { isOwnImageUrl } from './coverImage';
import { builtInCover } from './defaultCover';
import { logAutomation } from './log';

export const MAX_IMPORT_POSTS = 100;
export const MAX_IMPORT_BYTES = 4 * 1024 * 1024;

export interface ImportRow {
  position: number;
  title: string;
  slug: string;
  ok: boolean;
  action: PublishAction;
  publishAt: string | null;
  hasCover: boolean;
  errors: string[];
  warnings: string[];
}

export interface ImportReport {
  dryRun: boolean;
  rows: ImportRow[];
  valid: number;
  created: number;
}

interface Prepared {
  row: ImportRow;
  data?: Prisma.BlogPostUncheckedCreateInput;
}

/** Looked up once for the whole file: a database far from the server makes per-row queries slow. */
interface Lookups {
  defaultCover: string;
  categories: { name: string }[];
  existingSlugs: Set<string>;
  seen: Set<string>;
}

async function prepare(item: unknown, position: number, { defaultCover, categories, existingSlugs, seen }: Lookups): Promise<Prepared> {
  const raw = (typeof item === 'object' && item !== null && !Array.isArray(item) ? item : {}) as Record<string, unknown>;
  const row: ImportRow = {
    position,
    title: typeof raw.title === 'string' ? raw.title.slice(0, 200) : '',
    slug: typeof raw.slug === 'string' ? raw.slug.slice(0, 160) : '',
    ok: false,
    action: 'draft',
    publishAt: null,
    hasCover: false,
    errors: [],
    warnings: [],
  };

  const parsed = parseIncomingPost(item, 'create');
  if (!parsed.ok) {
    row.errors = parsed.errors;
    return { row };
  }
  const fields = parsed.fields as Required<Pick<IncomingFields, 'title' | 'slug' | 'description' | 'contentHtml'>> & IncomingFields;
  row.title = fields.title;
  row.slug = fields.slug;
  row.warnings = [...parsed.warnings];

  const action = raw.action ?? (raw.publishAt ? 'schedule' : 'draft');
  if (action !== 'draft' && action !== 'publish' && action !== 'schedule') {
    row.errors.push('action must be "draft", "publish" or "schedule".');
  } else row.action = action;

  let publishAt: Date | null = null;
  if (row.action === 'schedule') {
    const when = parseZonedDateTime(raw.publishAt);
    if (!when.ok) row.errors.push(when.error);
    else {
      publishAt = when.date;
      row.publishAt = publishAt.toISOString();
      if (publishAt.getTime() <= Date.now()) {
        row.warnings.push('This time has already passed. You will choose a new time (or publish now) when approving.');
      }
    }
  }

  let image = '';
  const cover = typeof raw.coverImage === 'string' ? raw.coverImage.trim() : '';
  if (cover) {
    if (isOwnImageUrl(cover)) image = cover;
    else row.warnings.push('coverImage was not used: a file import only accepts images already uploaded to this website, so the default cover is used. Change the cover after importing.');
  }
  image ||= defaultCover;
  row.hasCover = Boolean(image);

  if (seen.has(fields.slug)) row.errors.push(`The slug "${fields.slug}" appears twice in this file.`);
  seen.add(fields.slug);
  if (existingSlugs.has(fields.slug)) {
    row.errors.push(`A post with the slug "${fields.slug}" already exists.`);
  }

  const category = (await matchCategory(fields.category, row.warnings, categories)) ?? '';
  if (row.errors.length) return { row };

  row.ok = true;
  const waits = row.action !== 'draft';
  return {
    row,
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
      source: 'import',
      published: false,
      scheduledAt: null,
      publishedAt: publishAt ?? new Date(),
      reviewStatus: waits ? 'pending' : 'none',
      requestedAction: waits ? row.action : '',
      requestedAt: publishAt,
      reviewNote: '',
    },
  };
}

export async function importPosts(input: unknown, dryRun: boolean, adminName: string): Promise<ImportReport> {
  const items = Array.isArray(input) ? input : (input as { posts?: unknown } | null)?.posts;
  if (!Array.isArray(items) || items.length === 0) {
    throw new AutomationError('The file must contain a list of posts: [ { ... }, { ... } ].');
  }
  if (items.length > MAX_IMPORT_POSTS) {
    throw new AutomationError(`A file can hold at most ${MAX_IMPORT_POSTS} posts. This one has ${items.length}.`);
  }

  const [{ defaultCover }, categories, posts] = await Promise.all([
    getAutomationSettings(),
    blogCategories(),
    prisma.blogPost.findMany({ select: { slug: true } }),
  ]);
  const lookups: Lookups = { defaultCover, categories, existingSlugs: new Set(posts.map((p) => p.slug)), seen: new Set() };
  const prepared: Prepared[] = [];
  for (let i = 0; i < items.length; i++) prepared.push(await prepare(items[i], i + 1, lookups));

  let created = 0;
  if (!dryRun) {
    // A row with no cover of its own and no default cover set gets the website's built-in one, so a
    // missing cover never holds a post up. Only when the import is confirmed, never in the dry run.
    if (prepared.some((p) => p.data && !p.data.image)) {
      const cover = await builtInCover();
      for (const p of prepared) if (p.data && !p.data.image) p.data.image = cover;
    }
    for (const { row, data } of prepared) {
      if (!data) continue;
      try {
        await prisma.blogPost.create({ data });
        created++;
      } catch (err) {
        row.ok = false;
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          row.errors.push(`A post with the slug "${row.slug}" already exists.`);
        } else {
          console.error('[automation] import failed for', row.slug, err);
          row.errors.push('Could not be saved. See the server log.');
        }
      }
    }
    await logAutomation({
      actorType: 'admin',
      actor: adminName,
      action: 'import',
      detail: `Imported ${created} of ${items.length} posts from a file.`,
    });
  }

  const rows = prepared.map((p) => p.row);
  return { dryRun, rows, valid: rows.filter((r) => r.ok).length, created };
}
