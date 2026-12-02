'use client';

// Reading a post the way visitors will see it, before approving it.
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, CheckCircle2, Edit2, ExternalLink, Loader2 } from 'lucide-react';
import { adminAssetUrl } from '@/lib/adminAssets';
import { postStatus } from '@/lib/blogRules';
import { renderArticleHtml } from '@/lib/blogHtml';
import { summarizeSchema } from '@/lib/blogSchema';
import { formatJsonLd } from '@/lib/jsonLd';
import { SearchPreview } from '@/components/admin/SeoFields';
import { SourceBadge, StatusBadge } from '@/components/admin/PostBadges';
import ReviewActions, { formatWhen } from '@/components/admin/ReviewActions';

export default function PreviewBlogPostPage({ params }: { params: { id: string } }) {
  const [post, setPost] = useState<any>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/blog/${params.id}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not load the post.');
      setPost(body.post);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the post.');
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!post) {
    return (
      <div className="py-20 flex flex-col items-center gap-3">
        {error ? (
          <p role="alert" className="text-sm text-red-700">{error}</p>
        ) : (
          <Loader2 className="w-8 h-8 text-[#78B249] animate-spin" />
        )}
        <Link href="/admin/blog" className="text-xs font-bold text-[#467923] hover:underline">Back to Blog Posts</Link>
      </div>
    );
  }

  const status = postStatus(post);
  const held = ['pending', 'rejected', 'paused'].includes(post.reviewStatus);
  const schema = summarizeSchema(post.schemaJson || '');
  const schemaLabels = [...schema.automatic.map((type) => `${type} (automatic)`), ...schema.custom];
  const customSchemaText = formatJsonLd(post.schemaJson || '');

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={held ? '/admin/blog/automation' : '/admin/blog'}
          className="inline-flex items-center gap-2 text-xs font-semibold text-gray-500 hover:text-[#111827]">
          <ArrowLeft className="w-4 h-4" /> {held ? 'Back to review' : 'Back to Blog Posts'}
        </Link>
        <div className="flex items-center gap-2">
          {status === 'live' && (
            <Link href={`/journal/${post.slug}`} target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border border-gray-300 text-gray-700 hover:bg-gray-50">
              <ExternalLink className="w-3.5 h-3.5" /> View on website
            </Link>
          )}
          <Link href={`/admin/blog/${post.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border border-blue-200 text-blue-600 hover:bg-blue-50">
            <Edit2 className="w-3.5 h-3.5" /> Edit
          </Link>
        </div>
      </div>

      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-gray-200/80 shadow-sm flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={status} />
          <SourceBadge source={post.source} />
          {post.scheduledAt && status === 'scheduled' && <span className="text-xs text-gray-600">Publishes {formatWhen(post.scheduledAt)}</span>}
          {held && post.requestedAt && <span className="text-xs text-gray-600">Asked for {formatWhen(post.requestedAt)}</span>}
        </div>
        {post.reviewNote && <p className="text-xs text-gray-600">{post.reviewNote}</p>}
        {post.reviewedBy && !held && <p className="text-xs text-gray-500">Approved by {post.reviewedBy}.</p>}
        {done && (
          <p role="status" className="flex items-center gap-2 text-sm font-semibold text-green-800">
            <CheckCircle2 className="w-4 h-4" /> {done}
          </p>
        )}
        {error && (
          <p role="alert" className="flex items-center gap-2 text-sm text-red-700">
            <AlertCircle className="w-4 h-4" /> {error}
          </p>
        )}
        {held && (
          <ReviewActions
            key={post.updatedAt}
            post={post}
            onDone={(message) => {
              setDone(message);
              load();
            }}
          />
        )}
      </div>

      <SearchPreview title={post.title} description={post.description} slug={post.slug}
        metaTitle={post.metaTitle} metaDescription={post.metaDescription} />
      <div className="text-xs text-gray-500 -mt-3 flex flex-col gap-1.5">
        <p>
          Focus keyword: <strong className="text-gray-700">{post.focusKeyword || 'none'}</strong> · Structured data:{' '}
          <strong className="text-gray-700">{schemaLabels.join(', ') || 'none'}</strong>
        </p>
        {customSchemaText && (
          <details className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2">
            <summary className="cursor-pointer font-semibold text-gray-700">Show the saved schema markup</summary>
            <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-gray-800">{customSchemaText}</pre>
          </details>
        )}
      </div>

      <article className="bg-white p-5 sm:p-10 rounded-3xl border border-gray-200/80 shadow-sm">
        {post.badge && <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-xs font-semibold">{post.badge}</span>}
        <h1 className="mt-4 text-2xl sm:text-4xl font-semibold tracking-tight text-[#111827] leading-tight">{post.title}</h1>
        <p className="mt-3 text-sm sm:text-base text-gray-600 leading-relaxed">{post.subtitle || post.description}</p>
        {post.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={adminAssetUrl(post.image)} alt={post.title} className="w-full h-auto rounded-2xl mt-6" />
        ) : (
          <div className="mt-6 aspect-video rounded-2xl border border-dashed border-gray-300 flex items-center justify-center text-sm text-gray-400">
            No cover image yet
          </div>
        )}
        {/* Stored article HTML is cleaned on the server on every save. */}
        <div className="journal-prose mt-8" dangerouslySetInnerHTML={{ __html: renderArticleHtml(post.contentHtml, adminAssetUrl) }} />
      </article>
    </div>
  );
}
