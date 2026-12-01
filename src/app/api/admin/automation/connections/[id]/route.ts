// Disconnect an app: its tokens stop working immediately.
import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/access';
import { automationFailure } from '@/lib/automation/http';
import { revokeGrant } from '@/lib/automation/oauth';
import { logAutomation } from '@/lib/automation/log';

export const dynamic = 'force-dynamic';

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const gate = await requireSuperAdmin();
    if ('response' in gate) return gate.response;

    const name = gate.admin.name || gate.admin.email;
    if (!(await revokeGrant(params.id, name))) {
      return NextResponse.json({ error: 'That connection is already disconnected.' }, { status: 404 });
    }
    await logAutomation({ actorType: 'admin', actor: name, action: 'disconnect', detail: 'Disconnected an app.' });
    return NextResponse.json({ success: true });
  } catch (err) {
    return automationFailure(err, 'Could not disconnect.');
  }
}
