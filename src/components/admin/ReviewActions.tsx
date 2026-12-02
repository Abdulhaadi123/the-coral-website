'use client';

import React, { useState } from 'react';
import { Calendar, Check, Loader2, Send, X } from 'lucide-react';

export interface ReviewablePost {
  id: string;
  title: string;
  image: string;
  reviewStatus: string;
  requestedAction: string;
  requestedAt: string | null;
  /** The version being looked at: approval is refused if the post changed since. */
  updatedAt: string;
}

export function formatWhen(iso: string) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(new Date(iso));
}

const localInputValue = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

const primary =
  'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer';
const secondary =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold text-gray-700 border border-gray-300 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer';

/** Approve (as asked, now, or at another time) or reject one waiting post. */
export default function ReviewActions({ post, onDone }: { post: ReviewablePost; onDone: (message: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [panel, setPanel] = useState<'' | 'time' | 'reject'>('');
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const hasCover = Boolean(post.image);
  const wantsSchedule = post.requestedAction === 'schedule' && Boolean(post.requestedAt);
  const timePassed = wantsSchedule && new Date(post.requestedAt!).getTime() <= Date.now() + 30_000;
  const canReject = post.reviewStatus === 'pending' || post.reviewStatus === 'paused';

  const send = async (body: Record<string, unknown>, done: string) => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/blog/${post.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, version: post.updatedAt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save the decision.');
      onDone(done);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the decision.');
    } finally {
      setBusy(false);
    }
  };

  const approveAsAsked = () => {
    if (wantsSchedule) {
      return send({ decision: 'approve', mode: 'requested' }, `Approved. It will be published ${formatWhen(post.requestedAt!)}.`);
    }
    if (!confirm(`Publish "${post.title}" on the website now?`)) return;
    return send({ decision: 'approve', mode: 'publish' }, 'Approved and published.');
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {!timePassed && (
          <button type="button" onClick={approveAsAsked} disabled={busy} className={primary}
            style={{ background: 'linear-gradient(87.41deg, #78B249 2.16%, #598323 100.81%)' }}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            {wantsSchedule ? 'Approve schedule' : 'Approve & publish'}
          </button>
        )}
        {(wantsSchedule || timePassed) && (
          <button type="button" disabled={busy} className={secondary}
            onClick={() => confirm(`Publish "${post.title}" on the website now?`) && send({ decision: 'approve', mode: 'publish' }, 'Approved and published.')}>
            <Send className="w-3.5 h-3.5" /> Publish now
          </button>
        )}
        <button type="button" disabled={busy} className={secondary}
          onClick={() => {
            setPanel(panel === 'time' ? '' : 'time');
            if (!time) setTime(localInputValue(wantsSchedule && !timePassed ? new Date(post.requestedAt!) : new Date(Date.now() + 24 * 3600_000)));
          }}>
          <Calendar className="w-3.5 h-3.5" /> {timePassed ? 'Choose a new time' : 'Another time'}
        </button>
        {canReject && (
          <button type="button" disabled={busy} onClick={() => setPanel(panel === 'reject' ? '' : 'reject')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-40 cursor-pointer">
            <X className="w-3.5 h-3.5" /> Reject
          </button>
        )}
      </div>

      {!hasCover && <p className="text-xs text-gray-600">This post has no cover image, so the default cover is used when you approve it. You can change it afterwards.</p>}
      {timePassed && (
        <p className="text-xs font-semibold text-orange-700">
          The requested time ({formatWhen(post.requestedAt!)}) has passed. Publish now or choose a new time.
        </p>
      )}

      {panel === 'time' && (
        <div className="flex flex-wrap items-end gap-2 p-3 rounded-2xl bg-purple-50/70 border border-purple-200">
          <label className="flex flex-col gap-1 text-[11px] font-bold text-purple-900">
            Publish date &amp; time ({timeZone})
            <input type="datetime-local" value={time} min={localInputValue(new Date())} onChange={(e) => setTime(e.target.value)}
              className="px-3 py-2 rounded-xl border border-purple-300 bg-white text-xs font-medium text-gray-900" />
          </label>
          <button type="button" disabled={busy || !time} className={primary}
            style={{ background: 'linear-gradient(87.41deg, #8B5CF6 2.16%, #6D28D9 100.81%)' }}
            onClick={() => {
              const when = new Date(time);
              if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) return setError('Choose a date and time in the future.');
              send({ decision: 'approve', mode: 'schedule', scheduledAt: when.toISOString() }, `Approved. It will be published ${formatWhen(when.toISOString())}.`);
            }}>
            Approve for this time
          </button>
        </div>
      )}

      {panel === 'reject' && (
        <div className="flex flex-col gap-2 p-3 rounded-2xl bg-red-50/60 border border-red-200">
          <label className="text-[11px] font-bold text-red-800" htmlFor={`reason-${post.id}`}>
            Reason (optional). Claude can read it and send a corrected version.
          </label>
          <textarea id={`reason-${post.id}`} rows={2} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-red-200 bg-white text-xs text-gray-900 resize-none" />
          <button type="button" disabled={busy} onClick={() => send({ decision: 'reject', note }, 'Rejected.')}
            className="self-start px-4 py-2 rounded-full text-xs font-bold bg-red-600 hover:bg-red-700 text-white disabled:opacity-40 cursor-pointer">
            Reject post
          </button>
        </div>
      )}

      {error && <p role="alert" className="text-xs font-semibold text-red-600">{error}</p>}
    </div>
  );
}
