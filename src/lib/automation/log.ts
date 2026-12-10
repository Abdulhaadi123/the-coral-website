import prisma from '@/lib/db';

export interface LogEntry {
  actorType: 'claude' | 'admin' | 'system';
  actor?: string;
  action: string;
  postId?: string;
  postSlug?: string;
  ok?: boolean;
  detail?: string;
}

/** Writes one line of the audit trail. A logging problem never fails the action it describes. */
export async function logAutomation(entry: LogEntry): Promise<void> {
  try {
    await prisma.automationLog.create({
      data: {
        actorType: entry.actorType,
        actor: (entry.actor ?? '').slice(0, 120),
        action: entry.action,
        postId: entry.postId ?? '',
        postSlug: entry.postSlug ?? '',
        ok: entry.ok ?? true,
        detail: (entry.detail ?? '').slice(0, 500),
      },
    });
  } catch (err) {
    console.error('[automation] could not write the activity log:', err);
  }
}

/** How many posts the connector has successfully created or changed in the last 24 hours. */
export async function claudeWritesInLastDay(): Promise<number> {
  return prisma.automationLog.count({
    where: {
      actorType: 'claude',
      ok: true,
      action: { in: ['create_post', 'update_post', 'update_cover'] },
      createdAt: { gt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
  });
}
