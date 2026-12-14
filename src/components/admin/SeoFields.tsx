'use client';

import React from 'react';
import { FIELD_LIMITS, SEO_RECOMMENDED } from '@/lib/blogRules';
import { articleTitle } from '@/lib/searchTitle';

export interface SeoValues {
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  /**
   * JSON-LD as the admin typed it. Edited in the "Structured Data / Schema Markup" section
   * (SchemaMarkupSection), which sits below this card; it lives here so one form state carries
   * every search-engine field and is saved with the post.
   */
  schema: string;
}

export const EMPTY_SEO: SeoValues = { metaTitle: '', metaDescription: '', focusKeyword: '', schema: '' };

const inputClass =
  'w-full px-4 py-3 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#78B249]';
const labelClass = 'block text-xs font-bold text-gray-700 uppercase tracking-wider';

function Counter({ length, recommended }: { length: number; recommended: number }) {
  return (
    <span className={`text-[11px] font-semibold ${length > recommended ? 'text-amber-600' : 'text-gray-400'}`}>
      {length} / about {recommended}
    </span>
  );
}

/** How the post will roughly look as a search result. */
export function SearchPreview({
  title,
  description,
  slug,
  metaTitle,
  metaDescription,
}: {
  title: string;
  description: string;
  slug: string;
  metaTitle: string;
  metaDescription: string;
}) {
  const shownTitle = articleTitle({ title: title || 'Post title', metaTitle });
  const shownDescription = metaDescription || description || 'The post description appears here.';
  return (
    <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
      <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">Search preview</p>
      <p className="text-xs text-gray-600 truncate">thecoralroom.co › journal › {slug || 'post-slug'}</p>
      <p className="text-[#1a0dab] text-base leading-snug line-clamp-1 mt-0.5">{shownTitle}</p>
      <p className="text-xs text-gray-600 leading-relaxed line-clamp-2 mt-0.5">{shownDescription}</p>
    </div>
  );
}

export default function SeoFields({
  values,
  onChange,
  title,
  description,
  slug,
}: {
  values: SeoValues;
  onChange: (next: SeoValues) => void;
  title: string;
  description: string;
  slug: string;
}) {
  const set = (key: keyof SeoValues) => (value: string) => onChange({ ...values, [key]: value });

  return (
    <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200/80 shadow-sm flex flex-col gap-5">
      <div>
        <h2 className="text-sm font-bold text-[#111827]">Search engine (SEO)</h2>
        <p className="text-xs text-gray-500">Optional. Empty fields use the post title and description.</p>
      </div>

      <SearchPreview
        title={title}
        description={description}
        slug={slug}
        metaTitle={values.metaTitle}
        metaDescription={values.metaDescription}
      />

      <div>
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="seo-meta-title" className={labelClass}>Meta title</label>
          <Counter length={values.metaTitle.length} recommended={SEO_RECOMMENDED.metaTitle} />
        </div>
        <input id="seo-meta-title" type="text" maxLength={FIELD_LIMITS.metaTitle} value={values.metaTitle}
          onChange={(e) => set('metaTitle')(e.target.value)} className={inputClass} />
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="seo-meta-description" className={labelClass}>Meta description</label>
          <Counter length={values.metaDescription.length} recommended={SEO_RECOMMENDED.metaDescription} />
        </div>
        <textarea id="seo-meta-description" rows={3} maxLength={FIELD_LIMITS.metaDescription} value={values.metaDescription}
          onChange={(e) => set('metaDescription')(e.target.value)} className={`${inputClass} resize-none`} />
      </div>

      <div>
        <label htmlFor="seo-focus-keyword" className={`${labelClass} mb-2`}>Focus keyword</label>
        <input id="seo-focus-keyword" type="text" maxLength={FIELD_LIMITS.focusKeyword} value={values.focusKeyword}
          onChange={(e) => set('focusKeyword')(e.target.value)} placeholder="The main search phrase" className={inputClass} />
      </div>
    </div>
  );
}
