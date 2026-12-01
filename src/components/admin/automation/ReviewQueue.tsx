'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCheck, ClipboardCheck, Edit2, Eye, ImagePlus, Loader2 } from 'lucide-react';
import { adminAssetUrl } from '@/lib/adminAssets';
import { uploadAdminFile } from '@/lib/uploadClient';
import { SourceBadge, StatusBadge } from '@/components/admin/PostBadges';
import { SelectCheckbox } from '@/components/admin/BulkActionBar';
import ReviewActions, { formatWhen } from '@/components/admin/ReviewActions';
import type { PostStatus } from '@/lib/blogRules';
import { cardClass, type Notify, type QueuePost } from './types';

/** Can be approved exactly as asked, with no further choice to make. */
function readyAsAsked(post: QueuePost): boolean {
  if (!post.image || post.reviewStatus === 'rejected') return false;
  if (post.requestedAction !== 'schedule') return post.requestedAction === 'publish';
  return Boolean(post.requestedAt) && new Date(post.requestedAt!).getTime() > Date.now() + 60_000;
}

function requestText(post: QueuePost): string {
  if (post.requestedAction === 'schedule' && post.requestedAt) return `Asks to be published ${formatWhen(post.requestedAt)}`;
  if (post.requestedAction === 'publish') return 'Asks to be published as soon as it is approved';
  return 'No publish time asked for';
}

function QueueItem({
  post,
  selected,
  onSelect,
  onChanged,
  notify,
}: {
  post: QueuePost;
  selected: boolean;
  onSelect: () => void;
  onChanged: () => Promise<void>;
  notify: Notify;
}) {
  const [uploading, setUploading] = useState(false);

  const addCover = async (file: File) => {
    setUploading(true);
    try {
      const uploaded = await uploadAdminFile(file, 'coral-room/journal', { kind: 'image' });
      const res = await fetch(`/api/admin/blog/${post.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: uploaded.url }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not save the cover image.');
      notify('Cover image added.');
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <li className="flex flex-col sm:flex-row gap-4 p-4 rounded-2xl border border-gray-200">
      <div className="flex sm:flex-col items-start gap-3 shrink-0">
        {readyAsAsked(post) ? (
          <SelectCheckbox checked={selected} onChange={onSelect} label={`Select ${post.title}`} />
        ) : (
          <span className="w-4" aria-hidden />
        )}
      </div>
      <label className="relative w-full sm:w-40 aspect-video rounded-xl overflow-hidden bg-gray-50 border border-dashed border-gray-300 flex items-center justify-center cursor-pointer shrink-0 self-start group">
        {post.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={adminAssetUrl(post.image)} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1 text-[11px] font-bold text-gray-500">
            <ImagePlus className="w-5 h-5" /> Add cover image
          </span>
        )}
        {post.image && (
          <span className="absolute inset-0 bg-black/50 text-white text-[11px] font-bold flex items-center justify-center opacity-0 group-hover:opacity-100">
            Change image
          </span>
        )}
        {uploading && (
          <span className="absolute inset-0 bg-white/80 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#78B249]" />
          </span>
        )}
        <input type="file" accept="image/webp" className="hidden" disabled={uploading}
          aria-label={`Cover image for ${post.title}`}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) addCover(file);
          }} />
      </label>

      <div className="flex-1 min-w-0 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={post.reviewStatus as PostStatus} />
          <SourceBadge source={post.source} />
          {post.category && <span className="text-[11px] font-semibold text-gray-500">{post.category}</span>}
        </div>
        <div>
          <p className="text-sm font-bold text-[#111827] break-words">{post.title}</p>
          <p className="text-[11px] text-gray-400 font-mono break-all">/journal/{post.slug}</p>
        </div>
        <p className="text-xs text-gray-600">
          {requestText(post)}
          {post.focusKeyword && <> · keyword: <strong className="text-gray-800">{post.focusKeyword}</strong></>}
        </p>
        {post.reviewNote && (
          <p className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
            {post.reviewStatus === 'rejected' ? `Rejected by ${post.reviewedBy}: ` : ''}
            {post.reviewNote}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
          <Link href={`/admin/blog/${post.id}/preview`} className="inline-flex items-center gap-1 text-[#1B8183] hover:underline">
            <Eye className="w-3.5 h-3.5" /> Read it
          </Link>
          <Link href={`/admin/blog/${post.id}`} className="inline-flex items-center gap-1 text-blue-600 hover:underline">
            <Edit2 className="w-3.5 h-3.5" /> Edit
          </Link>
        </div>
        <ReviewActions
          key={post.updatedAt}
          post={post}
          onDone={(message) => {
            notify(message);
            onChanged();
          }}
        />
      </div>
    </li>
  );
}

export default function ReviewQueue({ posts, onChanged, notify }: { posts: QueuePost[]; onChanged: () => Promise<void>; notify: Notify }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const waiting = posts.filter((p) => p.reviewStatus !== 'rejected');
  const rejected = posts.filter((p) => p.reviewStatus === 'rejected');
  const ready = waiting.filter(readyAsAsked);
  const chosen = ready.filter((p) => selected.has(p.id));
  const allChosen = ready.length > 0 && chosen.length === ready.length;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const approveChosen = async () => {
    const publishNow = chosen.filter((p) => p.requestedAction === 'publish').length;
    const scheduled = chosen.length - publishNow;
    const parts = [scheduled && `schedule ${scheduled}`, publishNow && `publish ${publishNow} right now`].filter(Boolean);
    if (!confirm(`Approve ${chosen.length} post(s)? This will ${parts.join(' and ')}.`)) return;

    setBulkBusy(true);
    const failures: string[] = [];
    // One at a time, so each post is checked against the exact version shown here.
    for (const post of chosen) {
      try {
        const res = await fetch(`/api/admin/blog/${post.id}/review`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision: 'approve', mode: 'requested', version: post.updatedAt }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          failures.push(`${post.title}: ${body.error || 'failed'}`);
        }
      } catch {
        failures.push(`${post.title}: could not reach the server`);
      }
    }
    setSelected(new Set());
    setBulkBusy(false);
    if (failures.length) notify(`${chosen.length - failures.length} approved, ${failures.length} not: ${failures.join(' | ')}`, 'error');
    else notify(`${chosen.length} post(s) approved.`);
    await onChanged();
  };

  return (
    <section className={`${cardClass} flex flex-col gap-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-[#467923]" /> Waiting for review ({waiting.length})
        </h2>
        {ready.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-600 cursor-pointer">
              <SelectCheckbox checked={allChosen} indeterminate={!allChosen && chosen.length > 0}
                onChange={() => setSelected(allChosen ? new Set() : new Set(ready.map((p) => p.id)))} label="Select all ready posts" />
              Select all ready ({ready.length})
            </label>
            {chosen.length > 0 && (
              <button type="button" onClick={approveChosen} disabled={bulkBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white shadow-sm disabled:opacity-50 cursor-pointer"
                style={{ background: 'linear-gradient(87.41deg, #78B249 2.16%, #598323 100.81%)' }}>
                {bulkBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCheck className="w-3.5 h-3.5" />}
                Approve selected ({chosen.length})
              </button>
            )}
          </div>
        )}
      </div>

      {waiting.length === 0 ? (
        <p className="text-sm text-gray-500">Nothing is waiting.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {waiting.map((post) => (
            <QueueItem key={post.id} post={post} selected={selected.has(post.id)} onSelect={() => toggle(post.id)}
              onChanged={onChanged} notify={notify} />
          ))}
        </ul>
      )}

      {rejected.length > 0 && (
        <details>
          <summary className="text-sm font-bold text-gray-600 cursor-pointer">Rejected ({rejected.length})</summary>
          <ul className="flex flex-col gap-3 mt-3">
            {rejected.map((post) => (
              <QueueItem key={post.id} post={post} selected={false} onSelect={() => {}} onChanged={onChanged} notify={notify} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
