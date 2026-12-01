'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { showAdminToast } from '@/lib/adminToast';
import BlogTabs from '@/components/admin/BlogTabs';
import AutomationSwitches from '@/components/admin/automation/AutomationSwitches';
import ConnectClaude from '@/components/admin/automation/ConnectClaude';
import ReviewQueue from '@/components/admin/automation/ReviewQueue';
import ImportPosts from '@/components/admin/automation/ImportPosts';
import ActivityLog from '@/components/admin/automation/ActivityLog';
import type { Notify, Overview } from '@/components/admin/automation/types';

export default function BlogAutomationPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/automation', { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Could not load (error ${res.status}).`);
      setData(body as Overview);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load.');
    }
  }, []);

  useEffect(() => {
    load();
    // New posts from Claude appear without a manual refresh.
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 60_000);
    return () => clearInterval(timer);
  }, [load]);

  // The admin's pinned toast, so a message is seen wherever the page is scrolled to.
  const notify: Notify = useCallback((message, kind = 'success') => showAdminToast(message, kind), []);

  const waiting = data?.queue.filter((p) => p.reviewStatus !== 'rejected').length;

  return (
    <div className="flex flex-col gap-6 pb-10">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111827]">Blog Automation</h1>
          <p className="text-sm text-gray-500 mt-1">Let Claude send blog posts, and decide what goes live.</p>
        </div>
        <BlogTabs waiting={waiting ?? 0} />
      </div>

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{loadError}</span>
          <button type="button" onClick={load} className="inline-flex items-center gap-1.5 font-bold underline cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Try again
          </button>
        </div>
      )}

      {!data ? (
        !loadError && (
          <div className="bg-white rounded-3xl border border-gray-200 shadow-sm py-24 flex flex-col items-center gap-3">
            <Loader2 className="w-7 h-7 text-[#78B249] animate-spin" />
            <p className="text-sm text-gray-500">Loading...</p>
          </div>
        )
      ) : (
        <>
          <AutomationSwitches data={data} onChanged={load} notify={notify} />
          <ReviewQueue posts={data.queue} onChanged={load} notify={notify} />
          <ConnectClaude data={data} onChanged={load} notify={notify} />
          <ImportPosts onImported={load} notify={notify} />
          <ActivityLog rows={data.log} />
        </>
      )}
    </div>
  );
}
