import React from 'react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import Header from '@/components/Header';
import FooterSection from '@/components/FooterSection';
import { ProjectDetailViewer } from '@/components/ProjectDetailViewer';
import { projects as staticProjects } from '../data';
import prisma from '@/lib/db';
import { assetUrl } from '@/lib/assets';
import { shouldHidePakistanOnly } from '@/lib/geo';
import { SITE_NAME, SITE_URL } from '@/lib/site';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function findProject(slug: string) {
  let dbProject = null;
  try {
    dbProject = await prisma.project.findUnique({
      where: { slug },
      include: {
        videos: { orderBy: { order: 'asc' } },
        detailImages: { orderBy: { order: 'asc' } },
      },
    });
  } catch (err) {
    console.error('Error querying project from DB:', err);
  }
  const staticProject = staticProjects.find((p) => p.slug === slug);
  return dbProject || staticProject || null;
}

// A Pakistan-only project is off limits to visitors abroad (admins still see it).
async function isBlockedForVisitor(project: unknown): Promise<boolean> {
  if (!project || !(project as { pakistanOnly?: boolean }).pakistanOnly) return false;
  return shouldHidePakistanOnly();
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const project = await findProject(params.slug);
  if (!project) return {};
  if (await isBlockedForVisitor(project)) return { robots: { index: false, follow: false } };

  const description = `${project.title} — a ${project.category} project by The Coral Room${
    project.tags?.length ? `, covering ${project.tags.slice(0, 3).join(', ')}` : ''
  }.`;

  const canonical = `${SITE_URL}/portfolio/${project.slug}`;
  const images = project.image ? [{ url: assetUrl(project.image) }] : undefined;

  return {
    title: `${project.title} | The Coral Room Portfolio`,
    description,
    alternates: { canonical },
    openGraph: {
      title: project.title,
      description,
      url: canonical,
      type: 'website',
      siteName: SITE_NAME,
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title: project.title,
      description,
      images: project.image ? [assetUrl(project.image)] : undefined,
    },
  };
}

export default async function ProjectDetailPage({ params }: { params: { slug: string } }) {
  const { slug } = params;

  const project = await findProject(slug);

  if (!project) {
    notFound();
  }

  if (await isBlockedForVisitor(project)) {
    redirect('/portfolio-unavailable');
  }

  return (
    <main className="min-h-screen bg-white text-[#111827] flex flex-col w-full overflow-x-clip select-none">
      {/* Top Navbar */}
      <Header />

      {/* The case study is artwork drawn in the browser, so the server's HTML had no heading.
          This one is for search engines and screen readers; it takes no space. */}
      <h1 className="sr-only">{project.title}</h1>

      {/* Full Screen Showcase Image / Details */}
      <ProjectDetailViewer project={project} />

      {/* Bottom Footer */}
      <FooterSection />
    </main>
  );
}
