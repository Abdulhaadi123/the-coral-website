'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  UploadCloud,
  Loader2,
  Check,
  AlertCircle,
  Trash2,
  Calendar,
  Clock,
  ClipboardCheck,
} from 'lucide-react';
import { adminAssetUrl } from '@/lib/adminAssets';
import RichTextEditor from '@/components/admin/RichTextEditor';
import { CategorySelect } from '@/components/admin/CategorySelect';
import { uploadAdminFile, UploadTooLargeError } from '@/lib/uploadClient';
import SeoFields, { EMPTY_SEO } from '@/components/admin/SeoFields';
import SchemaMarkupSection from '@/components/admin/SchemaMarkupSection';
import { SourceBadge, StatusBadge } from '@/components/admin/PostBadges';
import { HELD_REVIEW_STATES, type PostStatus } from '@/lib/blogRules';
import { formatJsonLd, parseJsonLd } from '@/lib/jsonLd';

type PublishMode = 'publish' | 'schedule' | 'draft';

export default function EditBlogPostPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { id } = params;

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [badge, setBadge] = useState('');
  const [category, setCategory] = useState('Digital Marketing');
  const [order, setOrder] = useState('0');
  const [publishMode, setPublishMode] = useState<PublishMode>('publish');
  const [scheduledAt, setScheduledAt] = useState('');
  const [image, setImage] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [seo, setSeo] = useState(EMPTY_SEO);
  const [review, setReview] = useState({ status: 'none', note: '', source: 'manual' });
  // A post waiting for review is edited and saved here, but only goes out through "Approve".
  const held = HELD_REVIEW_STATES.includes(review.status);

  // True when the post was visible to visitors as loaded — saving it as a draft or scheduling it
  // would take it offline, which deserves a confirmation.
  const [wasLive, setWasLive] = useState(false);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const [initialLoading, setInitialLoading] = useState(true);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  // Kept only when the last rejection was an overridable size cap — lets "Upload
  // anyway" retry the exact same file without asking the admin to re-pick it.
  const [oversizedCover, setOversizedCover] = useState<File | null>(null);

  useEffect(() => {
    async function loadPost() {
      try {
        const res = await fetch(`/api/admin/blog/${id}`);
        const data = await res.json();
        if (data.success && data.post) {
          const p = data.post;
          setTitle(p.title);
          setSlug(p.slug);
          setSubtitle(p.subtitle || '');
          setDescription(p.description || '');
          setBadge(p.badge || '');
          setCategory(p.category || 'Digital Marketing');
          setOrder(String(p.order ?? 0));
          setImage(p.image || '');
          setContentHtml(p.contentHtml || '');
          setSeo({
            metaTitle: p.metaTitle || '',
            metaDescription: p.metaDescription || '',
            focusKeyword: p.focusKeyword || '',
            schema: formatJsonLd(p.schemaJson || ''),
          });
          setReview({ status: p.reviewStatus || 'none', note: p.reviewNote || '', source: p.source || 'manual' });
          setWasLive(Boolean(p.published || (p.scheduledAt && new Date(p.scheduledAt) <= new Date())));

          if (p.scheduledAt && !p.published && new Date(p.scheduledAt) > new Date()) {
            setPublishMode('schedule');
            const d = new Date(p.scheduledAt);
            const localIso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
            setScheduledAt(localIso);
          } else if (p.published || (p.scheduledAt && new Date(p.scheduledAt) <= new Date())) {
            // Published, or its scheduled time has passed and it is only waiting for the
            // scheduler's next pass — visitors already see it, so show it as live.
            setPublishMode('publish');
            setScheduledAt('');
          } else {
            setPublishMode('draft');
            setScheduledAt('');
          }
        } else {
          setError('Blog post not found');
        }
      } catch (e: any) {
        setError(e.message || 'Error loading post');
      } finally {
        setInitialLoading(false);
      }
    }
    loadPost();
  }, [id]);

  const handleCoverUpload = async (file: File, allowOverride = false) => {
    setUploadingCover(true);
    setError('');
    setOversizedCover(null);
    try {
      const data = await uploadAdminFile(file, 'coral-room/journal', { kind: 'image', allowOverride });
      setImage(data.url);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error uploading cover image');
      if (err instanceof UploadTooLargeError && err.overridable) setOversizedCover(file);
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const schemaCheck = parseJsonLd(seo.schema);
    if (!schemaCheck.ok) {
      setError(schemaCheck.error);
      return;
    }
    if (!held && publishMode !== 'draft' && !image) {
      setError('Add a cover image before publishing or scheduling this post.');
      return;
    }

    if (!held && publishMode === 'schedule') {
      if (!scheduledAt) {
        setError('Please select a date and time to schedule this post.');
        return;
      }
      const schedTime = new Date(scheduledAt).getTime();
      if (isNaN(schedTime) || schedTime <= Date.now()) {
        setError('Scheduled date and time must be in the future.');
        return;
      }
    }

    if (!held && wasLive && publishMode !== 'publish') {
      const outcome = publishMode === 'schedule' ? 'unpublished until the scheduled time' : 'unpublished and kept as a draft';
      if (!confirm(`This post is live right now. Saving will take it offline — it will be ${outcome}. Continue?`)) return;
    }

    setSaving(true);
    setError('');

    try {
      const res = await fetch(`/api/admin/blog/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          slug,
          subtitle,
          description,
          badge,
          category,
          image,
          contentHtml,
          ...seo,
          ...(held
            ? {}
            : {
                published: publishMode === 'publish',
                scheduledAt: publishMode === 'schedule' ? new Date(scheduledAt).toISOString() : null,
              }),
          order: Number(order) || 0,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update post');

      router.push(held ? `/admin/blog/${id}/preview` : '/admin/blog');
      router.refresh();
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error updating post');
    } finally {
      setSaving(false);
    }
  };

  // The schema markup section saves on its own: it sends only the schema, so nothing else being
  // edited on this screen is touched, and the public page refreshes straight away.
  const saveSchemaMarkup = async (text: string): Promise<string> => {
    const res = await fetch(`/api/admin/blog/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schema: text }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not save the schema markup.');
    return formatJsonLd(data.post?.schemaJson || '');
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to permanently delete this post?')) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/blog/${id}`, { method: 'DELETE' });
      if (res.ok) {
        router.push('/admin/blog');
        router.refresh();
      } else {
        alert('Failed to delete post');
      }
    } catch (e) {
      console.error(e);
      alert('Error deleting post');
    } finally {
      setDeleting(false);
    }
  };

  if (initialLoading) {
    return (
      <div className="py-20 text-center flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-[#78B249] animate-spin" />
        <span className="text-sm text-gray-500">Loading post...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-16">
      <div className="flex items-center justify-between">
        <Link
          href="/admin/blog"
          className="inline-flex items-center gap-2 text-xs font-semibold text-gray-500 hover:text-[#111827] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Blog Posts</span>
        </Link>

        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span>{deleting ? 'Deleting...' : 'Delete Post'}</span>
        </button>
      </div>

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#111827]">Edit Post: {title}</h1>
        <p className="text-sm text-gray-500 mt-1">Update the post details, cover image, or content.</p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex flex-wrap items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          <span>{error}</span>
          {oversizedCover && (
            <button
              type="button"
              onClick={() => handleCoverUpload(oversizedCover, true)}
              className="font-bold underline hover:no-underline cursor-pointer"
            >
              Upload anyway
            </button>
          )}
        </div>
      )}

      {held && (
        <div className="p-4 sm:p-5 rounded-2xl bg-orange-50 border border-orange-200 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <StatusBadge status={review.status as PostStatus} />
              <SourceBadge source={review.source} />
            </div>
            <p className="text-sm text-orange-900 mt-1.5">
              Saving keeps this post in review. To publish or schedule it, save your changes, then approve it.
            </p>
            {review.note && <p className="text-xs text-orange-800 mt-1 break-words">{review.note}</p>}
          </div>
          <Link
            href={`/admin/blog/${id}/preview`}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold bg-[#111827] text-white shrink-0"
          >
            <ClipboardCheck className="w-3.5 h-3.5" /> Review &amp; approve
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Post Details */}
          <div className="lg:col-span-7 flex flex-col gap-6 bg-white p-6 sm:p-8 rounded-3xl border border-gray-200/80 shadow-sm">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Post Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#78B249]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                URL Slug *
              </label>
              <div className="flex items-center rounded-xl border border-gray-200 overflow-hidden focus-within:ring-2 focus-within:ring-[#78B249]">
                <span className="bg-gray-50 px-3.5 py-3 text-xs text-gray-500 border-r border-gray-200">
                  /journal/
                </span>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full px-4 py-3 text-sm text-gray-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Subtitle
              </label>
              <p className="text-xs text-gray-400 mb-2">Shown under the title on the post page.</p>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#78B249]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Excerpt / Description *
              </label>
              <p className="text-xs text-gray-400 mb-2">Shown on listing cards and used as a fallback subtitle.</p>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#78B249] resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Badge
                </label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#78B249]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Category
                </label>
                <CategorySelect value={category} onChange={setCategory} type="blog" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Sort Order (0 = Top)
              </label>
              <input
                type="number"
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#78B249]"
              />
            </div>
          </div>

          {/* Right Column: Cover Image + Publish */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="bg-white p-6 rounded-3xl border border-gray-200/80 shadow-sm flex flex-col gap-4">
              <div>
                <h2 className="text-sm font-bold text-[#111827]">Cover Image *</h2>
                <p className="text-xs text-gray-500">Used on cards and the post hero banner (16:9). WebP only, 550KB max.</p>
              </div>

              {image ? (
                <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-gray-100 border border-gray-200 group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={adminAssetUrl(image)} alt="Cover preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <label className="cursor-pointer px-4 py-2 bg-white text-xs font-bold rounded-full shadow hover:bg-gray-100">
                      Change Image
                      <input
                        type="file"
                        accept="image/webp"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && handleCoverUpload(e.target.files[0])}
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <label className="border-2 border-dashed border-gray-200 hover:border-[#78B249] rounded-2xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors text-center bg-gray-50/50 hover:bg-green-50/30">
                  {uploadingCover ? (
                    <Loader2 className="w-6 h-6 text-[#78B249] animate-spin" />
                  ) : (
                    <UploadCloud className="w-6 h-6 text-gray-400" />
                  )}
                  <span className="text-xs font-semibold text-gray-600">
                    {uploadingCover ? 'Uploading...' : 'Click to upload cover image'}
                  </span>
                  <span className="text-[10px] text-gray-400">WebP only, 550KB max</span>
                  <input
                    type="file"
                    accept="image/webp"
                    disabled={uploadingCover}
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleCoverUpload(e.target.files[0])}
                  />
                </label>
              )}
            </div>

            {!held && (
            <div className="bg-white p-6 rounded-3xl border border-gray-200/80 shadow-sm flex flex-col gap-4">
              <h2 className="text-sm font-bold text-[#111827]">Publishing &amp; Schedule</h2>

              <div className="flex flex-col gap-2.5">
                {/* Mode 1: Publish Now */}
                <label className={`flex items-start gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${publishMode === 'publish' ? 'border-[#78B249] bg-green-50/40 ring-1 ring-[#78B249]/30' : 'border-gray-200 hover:border-gray-300'}`}>
                  <input
                    type="radio"
                    name="publishMode"
                    value="publish"
                    checked={publishMode === 'publish'}
                    onChange={() => setPublishMode('publish')}
                    className="mt-0.5 text-[#78B249] focus:ring-[#78B249]"
                  />
                  <div className="flex-1">
                    <span className="text-xs font-bold text-gray-900 block">Published Live</span>
                    <span className="text-[11px] text-gray-500">Live and visible to all website visitors</span>
                  </div>
                </label>

                {/* Mode 2: Schedule */}
                <label className={`flex items-start gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${publishMode === 'schedule' ? 'border-purple-400 bg-purple-50/40 ring-1 ring-purple-400/30' : 'border-gray-200 hover:border-gray-300'}`}>
                  <input
                    type="radio"
                    name="publishMode"
                    value="schedule"
                    checked={publishMode === 'schedule'}
                    onChange={() => setPublishMode('schedule')}
                    className="mt-0.5 text-purple-600 focus:ring-purple-500"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-purple-600" />
                      <span className="text-xs font-bold text-gray-900">Schedule for Later</span>
                    </div>
                    <span className="text-[11px] text-gray-500 block mt-0.5">Auto-publishes automatically at your chosen date &amp; time</span>
                  </div>
                </label>

                {publishMode === 'schedule' && (
                  <div className="p-3.5 bg-purple-50/70 rounded-2xl border border-purple-200 flex flex-col gap-2">
                    <label className="text-[11px] font-bold text-purple-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-purple-700" />
                      Publish Date &amp; Time *
                    </label>
                    <input
                      type="datetime-local"
                      required={publishMode === 'schedule'}
                      value={scheduledAt}
                      min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-purple-300 bg-white text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <p className="text-[10px] text-purple-700">
                      The post goes live automatically at this time ({timeZone}, your computer&apos;s timezone). Times in the past are not accepted.
                    </p>
                  </div>
                )}

                {/* Mode 3: Draft */}
                <label className={`flex items-start gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${publishMode === 'draft' ? 'border-amber-400 bg-amber-50/40 ring-1 ring-amber-400/30' : 'border-gray-200 hover:border-gray-300'}`}>
                  <input
                    type="radio"
                    name="publishMode"
                    value="draft"
                    checked={publishMode === 'draft'}
                    onChange={() => setPublishMode('draft')}
                    className="mt-0.5 text-amber-500 focus:ring-amber-400"
                  />
                  <div className="flex-1">
                    <span className="text-xs font-bold text-gray-900 block">Save as Draft</span>
                    <span className="text-[11px] text-gray-500">Keep hidden from visitors until ready</span>
                  </div>
                </label>
              </div>
            </div>
            )}

            <button
              type="submit"
              disabled={saving || uploadingCover}
              className="w-full py-4 px-6 rounded-full font-bold text-sm text-white flex items-center justify-center gap-2 shadow-md transition-all duration-300 hover:opacity-95 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 cursor-pointer"
              style={{
                background:
                  publishMode === 'schedule'
                    ? 'linear-gradient(87.41deg, #8B5CF6 2.16%, #6D28D9 100.81%)'
                    : 'linear-gradient(87.41deg, #78B249 2.16%, #598323 100.81%)',
              }}
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Changes...</span>
                </>
              ) : held ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Save Changes (stays in review)</span>
                </>
              ) : (
                <>
                  {publishMode === 'schedule' ? (
                    <>
                      <Calendar className="w-4 h-4" />
                      <span>Update Scheduled Date</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Save &amp; Update Live</span>
                    </>
                  )}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Full-width Content Editor */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200/80 shadow-sm flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#111827]">Post Content *</h2>
            <p className="text-xs text-gray-500">
              Use the toolbar to format text — bold, italic, headings, lists, links — exactly as it will appear on the live page.
            </p>
          </div>
          <RichTextEditor value={contentHtml} onChange={setContentHtml} articleBlocks allowImages imageFolder="coral-room/journal" />
        </div>

        <SeoFields values={seo} onChange={setSeo} title={title} description={description} slug={slug} />

        <SchemaMarkupSection
          value={seo.schema}
          onChange={(schema) => setSeo((current) => ({ ...current, schema }))}
          onSave={saveSchemaMarkup}
          live={wasLive}
        />
      </form>
    </div>
  );
}
