import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import prisma from '@/lib/db';
import { checkAccess, checkSignedIn } from '@/lib/access';
import { CACHE_TAGS, HOMEPAGE_POSTER_SETTING_KEY, HOMEPAGE_VIDEO_SETTING_KEY } from '@/lib/publicData';

// Admin data: never cached or prerendered.
export const dynamic = 'force-dynamic';

/** A preview image is an uploaded https image (or a site path) — never anything else a page could be pointed at. */
function isValidPosterUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 1000) return false;
  if (/^\/(?![\/\\])\S+$/.test(value)) return true;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

// GET the current override and its preview frame (null = using the built-in default) — any signed-in admin.
export async function GET() {
  try {
    const denied = await checkSignedIn();
    if (denied) return denied;

    const rows = await prisma.setting.findMany({
      where: { key: { in: [HOMEPAGE_VIDEO_SETTING_KEY, HOMEPAGE_POSTER_SETTING_KEY] } },
    });
    const value = (key: string) => rows.find((r) => r.key === key)?.value || null;
    return NextResponse.json(
      { success: true, url: value(HOMEPAGE_VIDEO_SETTING_KEY), posterUrl: value(HOMEPAGE_POSTER_SETTING_KEY) },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error: any) {
    console.error('Error reading homepage video setting:', error);
    return NextResponse.json({ error: 'Failed to load the current video' }, { status: 500 });
  }
}

/*
 * PUT a newly-uploaded video in as the homepage banner, optionally with its preview frame:
 *   { url, posterUrl? }  replaces the video. The previous preview frame belongs to the previous
 *                        video, so it is dropped unless a new one comes with it.
 *   { posterUrl }        sets the preview frame of the video that is already live.
 */
export async function PUT(req: NextRequest) {
  try {
    const denied = await checkAccess('homepage');
    if (denied) return denied;

    const { url, posterUrl } = await req.json();
    const hasUrl = url !== undefined && url !== null;
    const hasPoster = posterUrl !== undefined && posterUrl !== null;

    if (hasUrl && (!url || typeof url !== 'string')) {
      return NextResponse.json({ error: 'Missing video url' }, { status: 400 });
    }
    if (hasPoster && !isValidPosterUrl(posterUrl)) {
      return NextResponse.json({ error: 'The preview image must be an uploaded image' }, { status: 400 });
    }
    if (!hasUrl && !hasPoster) {
      return NextResponse.json({ error: 'Missing video url' }, { status: 400 });
    }

    if (hasUrl) {
      await prisma.setting.upsert({
        where: { key: HOMEPAGE_VIDEO_SETTING_KEY },
        create: { key: HOMEPAGE_VIDEO_SETTING_KEY, value: url },
        update: { value: url },
      });
      if (hasPoster) {
        await prisma.setting.upsert({
          where: { key: HOMEPAGE_POSTER_SETTING_KEY },
          create: { key: HOMEPAGE_POSTER_SETTING_KEY, value: posterUrl },
          update: { value: posterUrl },
        });
      } else {
        await prisma.setting.deleteMany({ where: { key: HOMEPAGE_POSTER_SETTING_KEY } });
      }
    } else {
      const video = await prisma.setting.findUnique({ where: { key: HOMEPAGE_VIDEO_SETTING_KEY } });
      if (!video?.value) {
        return NextResponse.json({ error: 'Upload a banner video first — the built-in video already has its own preview.' }, { status: 400 });
      }
      await prisma.setting.upsert({
        where: { key: HOMEPAGE_POSTER_SETTING_KEY },
        create: { key: HOMEPAGE_POSTER_SETTING_KEY, value: posterUrl },
        update: { value: posterUrl },
      });
    }

    revalidateTag(CACHE_TAGS.homepageVideo);

    const rows = await prisma.setting.findMany({
      where: { key: { in: [HOMEPAGE_VIDEO_SETTING_KEY, HOMEPAGE_POSTER_SETTING_KEY] } },
    });
    const value = (key: string) => rows.find((r) => r.key === key)?.value || null;
    return NextResponse.json({ success: true, url: value(HOMEPAGE_VIDEO_SETTING_KEY), posterUrl: value(HOMEPAGE_POSTER_SETTING_KEY) });
  } catch (error: any) {
    console.error('Error saving homepage video setting:', error);
    return NextResponse.json({ error: error.message || 'Failed to save the video' }, { status: 500 });
  }
}

// DELETE the override — the homepage goes back to its built-in default video (and its own preview).
export async function DELETE() {
  try {
    const denied = await checkAccess('homepage');
    if (denied) return denied;

    await prisma.setting.deleteMany({ where: { key: { in: [HOMEPAGE_VIDEO_SETTING_KEY, HOMEPAGE_POSTER_SETTING_KEY] } } });

    revalidateTag(CACHE_TAGS.homepageVideo);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error removing homepage video setting:', error);
    return NextResponse.json({ error: error.message || 'Failed to remove the video' }, { status: 500 });
  }
}
