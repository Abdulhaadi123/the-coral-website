import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { checkAccess, getCurrentAdmin } from '@/lib/access';
import { hasPermission } from '@/lib/permissions';
import { clampToNow, parseScheduledAt, publishDueAndRevalidate, revalidateBlog } from '@/lib/blogPublishing';
import { sanitizeArticleHtml } from '@/lib/blogHtml';
import { readSeoFields } from '@/lib/blogAdminFields';

export const dynamic = 'force-dynamic';

// GET all blog posts (admin — includes unpublished)
export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const canManageBlog = hasPermission(admin, 'blog');
    if (!canManageBlog && !hasPermission(admin, 'seo')) {
      return NextResponse.json({ error: 'You do not have permission to do this.' }, { status: 403 });
    }

    // The list must never show a post as "scheduled" after its time has passed.
    try {
      await publishDueAndRevalidate();
    } catch (e) {
      console.error('Error publishing due scheduled posts in GET /api/admin/blog:', e);
    }

    const posts = await prisma.blogPost.findMany({
      orderBy: [{ order: 'asc' }, { publishedAt: 'desc' }],
    });

    // The SEO screen lists every post to edit its title and description, so SEO
    // users get just those — not post bodies, covers or drafts' full content.
    // (The list itself is also what the blog screen's "waiting for review" count reads.)
    if (!canManageBlog) {
      return NextResponse.json({
        success: true,
        posts: posts.map((p) => ({ id: p.id, slug: p.slug, title: p.title, description: p.description })),
      });
    }

    return NextResponse.json({ success: true, posts });
  } catch (error: any) {
    console.error('Error fetching blog posts:', error);
    return NextResponse.json({ error: 'Failed to fetch blog posts' }, { status: 500 });
  }
}

// POST create blog post
export async function POST(req: NextRequest) {
  try {
    const denied = await checkAccess('blog');
    if (denied) return denied;

    const data = await req.json();
    const {
      title,
      slug,
      subtitle,
      description,
      badge,
      category,
      image,
      contentHtml,
      featured,
      published,
      order,
      publishedAt,
      scheduledAt,
    } = data;

    if (!title || !slug || !description || !image || !contentHtml) {
      return NextResponse.json(
        { error: 'Title, slug, description, cover image, and content are required' },
        { status: 400 }
      );
    }

    const seo = readSeoFields(data);
    if (!seo.ok) return NextResponse.json({ error: seo.error }, { status: 400 });

    const existing = await prisma.blogPost.findUnique({
      where: { slug: slug.trim().toLowerCase() },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'A blog post with this slug already exists' },
        { status: 400 }
      );
    }

    let scheduledDate: Date | null = null;
    if (scheduledAt) {
      const parsed = parseScheduledAt(scheduledAt);
      if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
      scheduledDate = parsed.date;
    }
    const isScheduled = Boolean(scheduledDate);
    const isPublished = isScheduled ? false : (published === undefined ? true : Boolean(published));

    const post = await prisma.blogPost.create({
      data: {
        title: title.trim(),
        slug: slug.trim().toLowerCase(),
        subtitle: subtitle ? subtitle.trim() : '',
        description: description.trim(),
        badge: badge ? badge.trim() : '',
        category: category ? category.trim() : '',
        image: image.trim(),
        contentHtml: sanitizeArticleHtml(String(contentHtml)),
        ...seo.columns,
        featured: Boolean(featured),
        published: isPublished,
        scheduledAt: scheduledDate,
        order: Number(order) || 0,
        publishedAt: isScheduled ? scheduledDate! : clampToNow(publishedAt ? new Date(publishedAt) : new Date()),
      },
    });

    await revalidateBlog([post.slug]);

    return NextResponse.json({ success: true, post }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating blog post:', error);
    return NextResponse.json({ error: error.message || 'Failed to create blog post' }, { status: 500 });
  }
}
