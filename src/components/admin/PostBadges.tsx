import React from 'react';
import { Bot, FileUp } from 'lucide-react';
import type { PostStatus } from '@/lib/blogRules';

const STATUS_STYLE: Record<PostStatus, { label: string; className: string }> = {
  live: { label: 'Published', className: 'bg-green-50 text-green-700 border-green-200' },
  scheduled: { label: 'Scheduled', className: 'bg-purple-50 text-purple-700 border-purple-200' },
  pending: { label: 'Needs review', className: 'bg-orange-50 text-orange-700 border-orange-200' },
  rejected: { label: 'Rejected', className: 'bg-red-50 text-red-700 border-red-200' },
  paused: { label: 'Paused', className: 'bg-slate-100 text-slate-700 border-slate-300' },
  draft: { label: 'Draft', className: 'bg-amber-50 text-amber-700 border-amber-200' },
};

export const statusStyle = (status: PostStatus) => STATUS_STYLE[status];

export function StatusBadge({ status }: { status: PostStatus }) {
  const style = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap ${style.className}`}>
      {style.label}
    </span>
  );
}

/** Marks posts that did not come from the admin editor. */
export function SourceBadge({ source }: { source?: string }) {
  if (source !== 'claude' && source !== 'import') return null;
  const claude = source === 'claude';
  const Icon = claude ? Bot : FileUp;
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border bg-sky-50 text-sky-700 border-sky-200 whitespace-nowrap">
      <Icon className="w-3 h-3" />
      {claude ? 'Claude' : 'Imported'}
    </span>
  );
}
