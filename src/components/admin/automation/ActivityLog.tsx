import React from 'react';
import Link from 'next/link';
import { History } from 'lucide-react';
import { formatWhen } from '@/components/admin/ReviewActions';
import { cardClass, type LogRow } from './types';

const ACTIONS: Record<string, string> = {
  connect: 'Connected an app',
  disconnect: 'Disconnected',
  create_post: 'Created a post',
  update_post: 'Changed a post',
  update_cover: 'Changed a live cover',
  approve_post: 'Approved',
  reject_post: 'Rejected',
  import: 'Imported a file',
  settings: 'Changed controls',
};

export default function ActivityLog({ rows }: { rows: LogRow[] }) {
  return (
    <section className={`${cardClass} flex flex-col gap-4`}>
      <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
        <History className="w-4 h-4 text-[#467923]" /> Activity (latest 50)
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-gray-500">No activity yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100 max-h-[420px] overflow-y-auto">
          {rows.map((row) => (
            <li key={row.id} className="py-2.5 flex flex-col sm:flex-row sm:gap-4 text-xs">
              <span className="text-gray-400 sm:w-44 shrink-0">{formatWhen(row.createdAt)}</span>
              <div className="min-w-0 flex-1">
                <p className="text-gray-800 break-words">
                  <strong className={row.ok ? 'text-[#111827]' : 'text-red-700'}>
                    {ACTIONS[row.action] ?? row.action}
                    {!row.ok && ' (refused)'}
                  </strong>{' '}
                  · {row.actorType === 'claude' ? `${row.actor || 'Claude'} (connector)` : row.actor || row.actorType}
                  {row.postSlug && row.postId && (
                    <>
                      {' · '}
                      <Link href={`/admin/blog/${row.postId}/preview`} className="text-[#1B8183] hover:underline break-all">
                        {row.postSlug}
                      </Link>
                    </>
                  )}
                </p>
                {row.detail && <p className="text-gray-500 break-words">{row.detail}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
