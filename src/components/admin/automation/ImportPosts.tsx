'use client';

import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileJson, Loader2, UploadCloud } from 'lucide-react';
import type { ImportReport } from '@/lib/automation/importPosts';
import { formatWhen } from '@/components/admin/ReviewActions';
import { cardClass, type Notify } from './types';

const EXAMPLE = `[
  {
    "title": "Article heading",
    "slug": "article-url-name",
    "description": "One or two sentences about the article.",
    "metaTitle": "Title for Google",
    "metaDescription": "Description for Google",
    "focusKeyword": "main keyword",
    "category": "SEO",
    "contentHtml": "<h2>...</h2><p>...</p>",
    "schema": [],
    "action": "schedule",
    "publishAt": "2026-12-05T10:00:00+05:00"
  }
]`;

const MAX_FILE_BYTES = 4 * 1024 * 1024;

export default function ImportPosts({ onImported, notify }: { onImported: () => Promise<void>; notify: Notify }) {
  const input = useRef<HTMLInputElement>(null);
  const [posts, setPosts] = useState<unknown>(null);
  const [fileName, setFileName] = useState('');
  const [report, setReport] = useState<ImportReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (list: unknown, dryRun: boolean): Promise<ImportReport> => {
    const res = await fetch('/api/admin/blog/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ posts: list, dryRun }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || 'Could not read the file.');
    return body as ImportReport;
  };

  const choose = async (file: File) => {
    setError('');
    setReport(null);
    setPosts(null);
    setFileName(file.name);
    if (file.size > MAX_FILE_BYTES) return setError('The file is too large (limit 4 MB).');
    setBusy(true);
    try {
      let parsed: unknown;
      try {
        parsed = JSON.parse((await file.text()).replace(/^﻿/, ''));
      } catch {
        throw new Error('This file is not valid JSON.');
      }
      const list = Array.isArray(parsed) ? parsed : (parsed as { posts?: unknown })?.posts;
      setPosts(list);
      setReport(await send(list, true));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the file.');
    } finally {
      setBusy(false);
    }
  };

  const confirmImport = async () => {
    if (!report) return;
    setBusy(true);
    setError('');
    try {
      const done = await send(posts, false);
      setReport(done);
      setPosts(null);
      notify(`${done.created} post(s) imported. Those asking to be published are waiting for review.`);
      await onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setBusy(false);
    }
  };

  const finished = Boolean(report && !report.dryRun);

  return (
    <section className={`${cardClass} flex flex-col gap-4`}>
      <div>
        <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
          <FileJson className="w-4 h-4 text-[#467923]" /> Import posts from a file
        </h2>
        <p className="text-xs text-gray-500 mt-1">
          A JSON file with up to 100 posts. The file is checked first. Nothing is published by importing: posts that ask to be
          published or scheduled wait for review. This works even when automation is off.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy} onClick={() => input.current?.click()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer">
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
          Choose JSON file
        </button>
        {fileName && <span className="text-xs text-gray-500 break-all">{fileName}</span>}
        <input ref={input} type="file" accept=".json,application/json" className="hidden" aria-label="JSON file of posts"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) choose(file);
          }} />
      </div>

      <details>
        <summary className="text-xs font-bold text-gray-600 cursor-pointer">File format</summary>
        <pre className="mt-2 p-3 rounded-xl bg-gray-50 border border-gray-200 text-[11px] leading-relaxed text-gray-700 overflow-x-auto">{EXAMPLE}</pre>
        <p className="text-[11px] text-gray-500 mt-1">
          &quot;action&quot; is draft, publish or schedule. &quot;publishAt&quot; needs a time zone (Pakistan is +05:00).
        </p>
      </details>

      {error && (
        <p role="alert" className="flex items-start gap-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </p>
      )}

      {report && (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-bold text-[#111827]">
            {finished ? `Imported ${report.created} of ${report.rows.length}.` : `${report.valid} of ${report.rows.length} posts are ready to import.`}
          </p>
          <ul className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pr-1">
            {report.rows.map((row) => (
              <li key={row.position} className={`flex gap-2.5 p-3 rounded-2xl border ${row.ok ? 'border-gray-200' : 'border-red-200 bg-red-50/50'}`}>
                {row.ok ? <CheckCircle2 className="w-4 h-4 text-[#467923] shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />}
                <div className="min-w-0 text-xs">
                  <p className="font-bold text-[#111827] break-words">
                    {row.position}. {row.title || '(no title)'}
                  </p>
                  {row.ok && (
                    <p className="text-gray-500">
                      {row.action === 'schedule' && row.publishAt ? `Schedule for ${formatWhen(row.publishAt)}` : row.action === 'publish' ? 'Publish after approval' : 'Draft'}
                      {!row.hasCover && ' · uses the default cover'}
                    </p>
                  )}
                  {row.errors.map((message) => <p key={message} className="text-red-700">{message}</p>)}
                  {row.warnings.map((message) => <p key={message} className="text-amber-700">{message}</p>)}
                </div>
              </li>
            ))}
          </ul>
          {!finished && report.valid > 0 && (
            <button type="button" disabled={busy || !posts} onClick={confirmImport}
              className="self-start inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold text-white shadow-sm disabled:opacity-50 cursor-pointer"
              style={{ background: 'linear-gradient(87.41deg, #78B249 2.16%, #598323 100.81%)' }}>
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Import {report.valid} post(s)
            </button>
          )}
        </div>
      )}
    </section>
  );
}
