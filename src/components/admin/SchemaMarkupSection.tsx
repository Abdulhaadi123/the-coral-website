'use client';

/*
 * "Structured Data / Schema Markup": the schema saved with ONE blog post (a Service, a FAQPage, a
 * BreadcrumbList …). It sits below the article and its search-engine fields, on both the new-post
 * and the edit-post screens.
 *
 * The BlogPosting that describes the article itself is not typed in anywhere: the website builds
 * it for every post (src/lib/blogSchema.ts), which is what the green line below announces.
 */
import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Code2, Loader2 } from 'lucide-react';
import { hasArticleSchema } from '@/lib/blogSchema';
import { parseJsonLd, schemaTypes } from '@/lib/jsonLd';

const PLACEHOLDER = `Paste your custom JSON-LD schema here...

Example:{"@context": "https://schema.org",
 "@type": "Service",
 "name": "SEO Services in Lahore"}`;

type Notice = { kind: 'ok' | 'error'; text: string };

/** What a valid schema will do on the page, in words. */
function describeValid(value: string): Notice {
  const parsed = parseJsonLd(value);
  if (!parsed.ok) return { kind: 'error', text: parsed.error };
  if (!parsed.items.length) return { kind: 'ok', text: 'Nothing to save: the field is empty, so only the automatic BlogPosting is used.' };
  const types = schemaTypes(parsed.items).join(', ') || 'schema';
  const replaces = hasArticleSchema(parsed.items) ? ' This includes the article itself, so it replaces the automatic BlogPosting.' : '';
  return { kind: 'ok', text: `Valid JSON-LD: ${types}.${replaces}` };
}

export default function SchemaMarkupSection({
  value,
  onChange,
  onSave,
  live = false,
}: {
  value: string;
  onChange: (next: string) => void;
  /**
   * Saves the schema on its own and returns the stored text. Given on the edit screen. On the
   * new-post screen there is no post to save into yet, so the schema is saved with the post.
   */
  onSave?: (value: string) => Promise<string>;
  /** Whether the post is visible to visitors now (changes what "saved" means). */
  live?: boolean;
}) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saving, setSaving] = useState(false);

  const validate = () => setNotice(value.trim() ? describeValid(value) : { kind: 'ok', text: 'The field is empty. Only the automatic BlogPosting is used.' });

  const save = async () => {
    if (!onSave) return;
    const checked = value.trim() ? describeValid(value) : null;
    if (checked?.kind === 'error') return setNotice(checked);

    setSaving(true);
    setNotice(null);
    try {
      const stored = await onSave(value);
      onChange(stored);
      const where = live ? 'It is on this post’s page now.' : 'It goes on the page when the post is published.';
      setNotice({ kind: 'ok', text: `${stored.trim() ? 'Schema markup saved.' : 'Custom schema removed.'} ${where}` });
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof Error ? err.message : 'Could not save the schema markup.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="schema-markup-title" className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200/80 shadow-sm flex flex-col gap-5">
      <div className="flex items-center gap-2.5 pb-4 border-b border-gray-200/80">
        <Code2 className="w-5 h-5 text-[#111827]" aria-hidden="true" />
        <h2 id="schema-markup-title" className="text-base font-bold text-[#111827]">Structured Data / Schema Markup</h2>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-gray-700">Automatic BlogPosting Schema</p>
        <p className="flex items-center gap-2 text-base text-gray-800">
          <CheckCircle2 className="w-5 h-5 text-[#2f7d32] shrink-0" aria-hidden="true" />
          Enabled automatically for every blog post
        </p>
        <p className="text-xs text-gray-500">
          Built from this post’s title, description, cover and dates every time the page loads, and it names The Coral Room with its address and founding year, so it is always up to date.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="schema-markup-json" className="text-sm font-semibold text-gray-700">Custom JSON-LD Schema</label>
        <textarea
          id="schema-markup-json"
          rows={Math.min(Math.max(value.split('\n').length + 1, 7), 20)}
          spellCheck={false}
          value={value}
          placeholder={PLACEHOLDER}
          aria-describedby="schema-markup-help"
          onChange={(e) => {
            setNotice(null);
            onChange(e.target.value);
          }}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50/70 text-xs sm:text-sm text-gray-900 font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#78B249] focus:bg-white"
        />
        <p id="schema-markup-help" className="text-sm text-gray-500">
          Optional. Supports Service, FAQPage, BreadcrumbList and other relevant schema types. You can paste it with or without its &lt;script&gt; tags.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={validate}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-gray-300 bg-white text-sm font-semibold text-[#111827] hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          Validate JSON
        </button>

        {onSave ? (
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#111827] text-sm font-semibold text-white hover:bg-black disabled:opacity-60 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {saving ? 'Saving…' : 'Save Schema Markup'}
          </button>
        ) : (
          <p className="text-xs text-gray-500 max-w-xs">It is saved together with the post when you publish, schedule or save it as a draft.</p>
        )}
      </div>

      {notice && (
        <p
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2 text-sm font-semibold ${notice.kind === 'error' ? 'text-red-600' : 'text-[#467923]'}`}
        >
          {notice.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          )}
          <span className="break-words min-w-0">{notice.text}</span>
        </p>
      )}
    </section>
  );
}
