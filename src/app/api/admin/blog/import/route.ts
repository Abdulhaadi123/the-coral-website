// Check (dryRun) or load a JSON file of blog posts.
import { NextResponse } from 'next/server';
import { getCurrentAdmin } from '@/lib/access';
import { hasPermission } from '@/lib/permissions';
import { automationFailure, readLimitedText } from '@/lib/automation/http';
import { importPosts, MAX_IMPORT_BYTES } from '@/lib/automation/importPosts';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!hasPermission(admin, 'blog')) {
      return NextResponse.json({ error: 'You do not have permission to do this.' }, { status: 403 });
    }

    const text = await readLimitedText(req, MAX_IMPORT_BYTES);
    if (text === null) return NextResponse.json({ error: 'The file is too large (limit 4 MB).' }, { status: 413 });
    let body: { posts?: unknown; dryRun?: unknown };
    try {
      body = JSON.parse(text);
    } catch {
      return NextResponse.json({ error: 'The file is not valid JSON.' }, { status: 400 });
    }

    // Anything but an explicit false is only a check, so a missing flag can never write.
    const report = await importPosts(body.posts, body.dryRun !== false, admin.name || admin.email);
    return NextResponse.json({ success: true, ...report });
  } catch (err) {
    return automationFailure(err, 'Could not read the file.');
  }
}
