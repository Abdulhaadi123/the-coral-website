// Approve or reject a post that is waiting for review.
import { NextResponse } from 'next/server';
import { getCurrentAdmin } from '@/lib/access';
import { hasPermission } from '@/lib/permissions';
import { automationFailure } from '@/lib/automation/http';
import { approvePost, rejectPost } from '@/lib/automation/posts';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasPermission(admin, 'blog')) {
      return NextResponse.json({ error: 'You do not have permission to do this.' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    const name = admin.name || admin.email;
    if (body?.decision === 'approve') {
      return NextResponse.json({ success: true, post: await approvePost(params.id, body, name) });
    }
    if (body?.decision === 'reject') {
      return NextResponse.json({ success: true, post: await rejectPost(params.id, body, name) });
    }
    return NextResponse.json({ error: 'decision must be "approve" or "reject".' }, { status: 400 });
  } catch (err) {
    return automationFailure(err, 'Could not save the decision.');
  }
}
