/*
 * The blog automation switches, kept in the Setting table, and what happens to waiting posts
 * when they are flipped. Safe defaults: automation OFF, approval required.
 */
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/db';

const KEYS = {
  enabled: 'blog_automation_enabled',
  requireApproval: 'blog_automation_require_approval',
  dailyLimit: 'blog_automation_daily_limit',
  defaultCover: 'blog_automation_default_cover',
} as const;

export const DEFAULT_DAILY_LIMIT = 60;
export const MAX_DAILY_LIMIT = 500;

export interface AutomationSettings {
  /** The master switch. Off: the connector cannot read or write anything. */
  enabled: boolean;
  /** On: nothing the connector sends goes live or gets scheduled until a person approves it. */
  requireApproval: boolean;
  /** Most posts the connector may create or change in any 24 hours. */
  dailyLimit: number;
  /** Cover image given to incoming posts that arrive without one. "" = they wait for one. */
  defaultCover: string;
}

type Db = Prisma.TransactionClient | typeof prisma;

export async function getAutomationSettings(db: Db = prisma): Promise<AutomationSettings> {
  const rows = await db.setting.findMany({ where: { key: { in: Object.values(KEYS) } } });
  const value = new Map(rows.map((r) => [r.key, r.value]));
  const limit = Number(value.get(KEYS.dailyLimit));
  return {
    enabled: value.get(KEYS.enabled) === 'true',
    requireApproval: value.get(KEYS.requireApproval) !== 'false',
    dailyLimit: Number.isInteger(limit) && limit >= 1 && limit <= MAX_DAILY_LIMIT ? limit : DEFAULT_DAILY_LIMIT,
    defaultCover: value.get(KEYS.defaultCover) ?? '',
  };
}

const PAUSED_NOTE = 'Paused because automation was switched off.';

/** Claude posts that are still waiting for their scheduled time. */
export function waitingClaudeSchedules(now: Date = new Date()): Prisma.BlogPostWhereInput {
  return { source: 'claude', published: false, scheduledAt: { gt: now } };
}

/**
 * Switching automation off takes the connector's not-yet-live posts out of the schedule. The
 * time is remembered, so switching back on can restore it.
 */
async function pauseSchedules(db: Db): Promise<number> {
  const waiting = await db.blogPost.findMany({
    where: waitingClaudeSchedules(),
    select: { id: true, scheduledAt: true },
  });
  for (const post of waiting) {
    await db.blogPost.update({
      where: { id: post.id },
      data: {
        reviewStatus: 'paused',
        requestedAction: 'schedule',
        requestedAt: post.scheduledAt,
        scheduledAt: null,
        reviewNote: PAUSED_NOTE,
      },
    });
  }
  return waiting.length;
}

/**
 * Switching back on puts paused posts on their original time again if it is still ahead. Posts
 * whose time passed stay paused for a person to decide: nothing is ever published late by itself.
 */
async function resumeSchedules(db: Db, requireApproval: boolean) {
  const paused = await db.blogPost.findMany({
    where: { source: 'claude', reviewStatus: 'paused' },
    select: { id: true, requestedAt: true, reviewedBy: true, image: true },
  });
  let resumed = 0;
  let backToReview = 0;
  const soonest = Date.now() + 60_000;

  for (const post of paused) {
    if (!post.requestedAt || post.requestedAt.getTime() < soonest || !post.image) continue;
    const humanApproved = Boolean(post.reviewedBy);
    if (requireApproval && !humanApproved) {
      await db.blogPost.update({ where: { id: post.id }, data: { reviewStatus: 'pending', reviewNote: '' } });
      backToReview++;
      continue;
    }
    await db.blogPost.update({
      where: { id: post.id },
      data: {
        reviewStatus: humanApproved ? 'approved' : 'none',
        scheduledAt: post.requestedAt,
        publishedAt: post.requestedAt,
        requestedAction: '',
        requestedAt: null,
        reviewNote: '',
      },
    });
    resumed++;
  }
  return { resumed, backToReview, stillPaused: paused.length - resumed - backToReview };
}

export interface SettingsChange {
  settings: AutomationSettings;
  paused: number;
  resumed: number;
  backToReview: number;
  stillPaused: number;
}

export async function updateAutomationSettings(patch: Partial<AutomationSettings>): Promise<SettingsChange> {
  return prisma.$transaction(
    async (tx) => {
      const before = await getAutomationSettings(tx);
      const writes: [string, string][] = [];
      if (patch.enabled !== undefined) writes.push([KEYS.enabled, String(patch.enabled)]);
      if (patch.requireApproval !== undefined) writes.push([KEYS.requireApproval, String(patch.requireApproval)]);
      if (patch.dailyLimit !== undefined) writes.push([KEYS.dailyLimit, String(patch.dailyLimit)]);
      if (patch.defaultCover !== undefined) writes.push([KEYS.defaultCover, patch.defaultCover]);
      for (const [key, value] of writes) {
        await tx.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
      }

      const settings = await getAutomationSettings(tx);
      const change: SettingsChange = { settings, paused: 0, resumed: 0, backToReview: 0, stillPaused: 0 };
      if (before.enabled && !settings.enabled) change.paused = await pauseSchedules(tx);
      if (!before.enabled && settings.enabled) Object.assign(change, await resumeSchedules(tx, settings.requireApproval));
      return change;
    },
    { timeout: 30_000, maxWait: 10_000 }
  );
}
