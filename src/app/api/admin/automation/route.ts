/*
 * Data and switches for Admin > Blog Posts > Automation. Anyone with blog access can see it and
 * review posts; only a Super Admin can change the switches or disconnect an app.
 */
import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getCurrentAdmin, requireSuperAdmin } from '@/lib/access';
import { hasPermission, isSuper } from '@/lib/permissions';
import { publishDueAndRevalidate } from '@/lib/blogPublishing';
import { automationFailure } from '@/lib/automation/http';
import { listConnections } from '@/lib/automation/oauth';
import {
  getAutomationSettings,
  MAX_DAILY_LIMIT,
  updateAutomationSettings,
  waitingClaudeSchedules,
  type AutomationSettings,
} from '@/lib/automation/settings';
import { claudeWritesInLastDay, logAutomation } from '@/lib/automation/log';
import { isOwnImageUrl } from '@/lib/automation/importPosts';
import { connectorUrl } from '@/lib/automation/urls';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasPermission(admin, 'blog')) {
      return NextResponse.json({ error: 'You do not have permission to do this.' }, { status: 403 });
    }

    // Just the number shown on the "Automation" tab.
    if (new URL(req.url).searchParams.get('summary') === '1') {
      const waiting = await prisma.blogPost.count({ where: { reviewStatus: { in: ['pending', 'paused'] } } });
      return NextResponse.json({ success: true, waiting });
    }

    try {
      await publishDueAndRevalidate();
    } catch (e) {
      console.error('[automation] could not publish due posts while loading the screen:', e);
    }

    const [settings, connections, queue, scheduledByClaude, usedToday, log] = await Promise.all([
      getAutomationSettings(),
      listConnections(),
      prisma.blogPost.findMany({
        where: { reviewStatus: { in: ['pending', 'paused', 'rejected'] } },
        orderBy: [{ requestedAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
        select: {
          id: true, slug: true, title: true, image: true, category: true, focusKeyword: true, source: true,
          reviewStatus: true, requestedAction: true, requestedAt: true, reviewNote: true, reviewedBy: true,
          createdAt: true, updatedAt: true,
        },
      }),
      prisma.blogPost.count({ where: waitingClaudeSchedules() }),
      claudeWritesInLastDay(),
      prisma.automationLog.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);

    return NextResponse.json({
      success: true,
      settings,
      canManage: isSuper(admin),
      connectorUrl: connectorUrl(),
      connections,
      queue,
      scheduledByClaude,
      usedToday,
      log,
    });
  } catch (err) {
    return automationFailure(err, 'Could not load the automation screen.');
  }
}

export async function PUT(req: Request) {
  try {
    const gate = await requireSuperAdmin();
    if ('response' in gate) return gate.response;

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return NextResponse.json({ error: 'Nothing to change.' }, { status: 400 });

    const patch: Partial<AutomationSettings> = {};
    for (const key of ['enabled', 'requireApproval'] as const) {
      if (body[key] === undefined) continue;
      if (typeof body[key] !== 'boolean') return NextResponse.json({ error: `${key} must be true or false.` }, { status: 400 });
      patch[key] = body[key] as boolean;
    }
    if (body.dailyLimit !== undefined) {
      const limit = Number(body.dailyLimit);
      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_DAILY_LIMIT) {
        return NextResponse.json({ error: `The daily limit must be a whole number from 1 to ${MAX_DAILY_LIMIT}.` }, { status: 400 });
      }
      patch.dailyLimit = limit;
    }
    if (body.defaultCover !== undefined) {
      const cover = typeof body.defaultCover === 'string' ? body.defaultCover.trim() : null;
      if (cover === null || (cover !== '' && !isOwnImageUrl(cover))) {
        return NextResponse.json({ error: 'Upload the default cover image here first.' }, { status: 400 });
      }
      patch.defaultCover = cover;
    }
    if (Object.keys(patch).length === 0) return NextResponse.json({ error: 'Nothing to change.' }, { status: 400 });

    const before = await getAutomationSettings();
    const change = await updateAutomationSettings(patch);

    const parts: string[] = [];
    if (before.enabled !== change.settings.enabled) parts.push(`automation ${change.settings.enabled ? 'on' : 'off'}`);
    if (before.requireApproval !== change.settings.requireApproval) {
      parts.push(`approval ${change.settings.requireApproval ? 'required' : 'not required'}`);
    }
    if (before.dailyLimit !== change.settings.dailyLimit) parts.push(`daily limit ${change.settings.dailyLimit}`);
    if (before.defaultCover !== change.settings.defaultCover) {
      parts.push(change.settings.defaultCover ? 'default cover changed' : 'default cover removed');
    }
    if (change.paused) parts.push(`${change.paused} scheduled post(s) paused`);
    if (change.resumed) parts.push(`${change.resumed} post(s) put back on schedule`);
    if (parts.length) {
      await logAutomation({
        actorType: 'admin',
        actor: gate.admin.name || gate.admin.email,
        action: 'settings',
        detail: `Changed: ${parts.join(', ')}.`,
      });
    }

    return NextResponse.json({ success: true, ...change });
  } catch (err) {
    return automationFailure(err, 'Could not save the setting.');
  }
}
