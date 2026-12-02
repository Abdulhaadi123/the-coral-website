'use client';

import React, { useEffect, useState } from 'react';
import { Bot, ImageIcon, Loader2, ShieldCheck, UploadCloud } from 'lucide-react';
import { adminAssetUrl } from '@/lib/adminAssets';
import { uploadAdminFile } from '@/lib/uploadClient';
import { cardClass, type Notify, type Overview, type Settings } from './types';

function SwitchRow({
  icon: Icon,
  title,
  detail,
  checked,
  disabled,
  busy,
  onToggle,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  detail: string;
  checked: boolean;
  disabled: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  return (
    <div className={`flex items-center gap-4 p-4 rounded-2xl border transition-colors ${checked ? 'border-[#78B249] bg-[#78B249]/5' : 'border-gray-200 bg-white'}`}>
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${checked ? 'bg-[#111827] text-[#9FE66F]' : 'bg-gray-100 text-gray-500'}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-[#111827]">{title}</p>
        <p className="text-xs text-gray-500 mt-0.5">{detail}</p>
      </div>
      {busy && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        disabled={disabled || busy}
        onClick={onToggle}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${checked ? 'bg-[#78B249]' : 'bg-gray-300'}`}
      >
        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
      </button>
    </div>
  );
}

export default function AutomationSwitches({
  data,
  onChanged,
  notify,
}: {
  data: Overview;
  onChanged: () => Promise<void>;
  notify: Notify;
}) {
  const { settings, canManage } = data;
  const [busy, setBusy] = useState<keyof Settings | ''>('');
  const [limit, setLimit] = useState(String(settings.dailyLimit));

  useEffect(() => setLimit(String(settings.dailyLimit)), [settings.dailyLimit]);

  const save = async (key: keyof Settings, value: boolean | number | string) => {
    setBusy(key);
    try {
      const res = await fetch('/api/admin/automation', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not save.');
      const notes = ['Saved.'];
      if (body.paused) notes.push(`${body.paused} scheduled post(s) were paused.`);
      if (body.resumed) notes.push(`${body.resumed} post(s) are back on schedule.`);
      if (body.backToReview) notes.push(`${body.backToReview} post(s) went back to review.`);
      if (body.stillPaused) notes.push(`${body.stillPaused} post(s) stay paused: their time passed or they have no cover.`);
      notify(notes.join(' '));
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save.', 'error');
    } finally {
      setBusy('');
    }
  };

  const toggleAutomation = () => {
    if (settings.enabled) {
      const waiting = data.scheduledByClaude;
      const extra = waiting ? ` ${waiting} post(s) Claude has scheduled will be paused.` : '';
      if (!confirm(`Switch automation off? Claude will not be able to read, send or change anything.${extra}`)) return;
    }
    save('enabled', !settings.enabled);
  };

  const toggleApproval = () => {
    if (
      settings.requireApproval &&
      !confirm('Switch approval off? Posts from Claude will be published or scheduled without anyone checking them first.')
    ) {
      return;
    }
    save('requireApproval', !settings.requireApproval);
  };

  const uploadCover = async (file: File) => {
    setBusy('defaultCover');
    try {
      const uploaded = await uploadAdminFile(file, 'coral-room/journal', { kind: 'image' });
      await save('defaultCover', uploaded.url);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setBusy('');
    }
  };

  const limitChanged = limit !== String(settings.dailyLimit);

  return (
    <section className={`${cardClass} flex flex-col gap-4`}>
      <div>
        <h2 className="text-base font-bold text-[#111827]">Controls</h2>
        {!canManage && <p className="text-xs text-amber-700 font-semibold mt-1">Only a Super Admin can change these.</p>}
      </div>

      <SwitchRow
        icon={Bot}
        title="Claude automation"
        detail={
          settings.enabled
            ? 'ON — Claude can send posts. Writing posts yourself works as usual.'
            : 'OFF — Claude cannot read, send or change anything. Writing posts yourself works as usual.'
        }
        checked={settings.enabled}
        disabled={!canManage}
        busy={busy === 'enabled'}
        onToggle={toggleAutomation}
      />
      <SwitchRow
        icon={ShieldCheck}
        title="Approval required"
        detail={
          settings.requireApproval
            ? 'ON — nothing from Claude is published or scheduled until someone approves it here.'
            : 'OFF — Claude’s posts are published or scheduled directly, with no one checking first.'
        }
        checked={settings.requireApproval}
        disabled={!canManage}
        busy={busy === 'requireApproval'}
        onToggle={toggleApproval}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl border border-gray-200">
          <label htmlFor="daily-limit" className="text-sm font-bold text-[#111827]">Daily limit</label>
          <p className="text-xs text-gray-500 mt-0.5">
            Most posts Claude may create or change in 24 hours. Used now: {data.usedToday}.
          </p>
          <div className="flex items-center gap-2 mt-3">
            <input id="daily-limit" type="number" min={1} max={500} value={limit} disabled={!canManage}
              onChange={(e) => setLimit(e.target.value)}
              className="w-24 px-3 py-2 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#78B249] disabled:opacity-50" />
            {canManage && limitChanged && (
              <button type="button" disabled={busy === 'dailyLimit'} onClick={() => save('dailyLimit', Number(limit))}
                className="px-4 py-2 rounded-full text-xs font-bold bg-[#111827] text-white disabled:opacity-50 cursor-pointer">
                Save
              </button>
            )}
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-gray-200">
          <p className="text-sm font-bold text-[#111827]">Default cover image</p>
          <p className="text-xs text-gray-500 mt-0.5">
            Used when Claude sends a post without a cover image. If none is set, the website's built-in cover is used, so a post never waits for someone to add a cover.
          </p>
          <div className="flex items-center gap-3 mt-3">
            <div className="w-24 aspect-video rounded-lg bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center shrink-0">
              {settings.defaultCover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={adminAssetUrl(settings.defaultCover)} alt="Default cover" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-5 h-5 text-gray-300" />
              )}
            </div>
            {canManage && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border border-gray-300 text-gray-700 hover:bg-gray-50 cursor-pointer">
                  {busy === 'defaultCover' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                  {settings.defaultCover ? 'Replace' : 'Upload'}
                  <input type="file" accept="image/webp" className="hidden" disabled={busy === 'defaultCover'}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) uploadCover(file);
                    }} />
                </label>
                {settings.defaultCover && (
                  <button type="button" onClick={() => save('defaultCover', '')}
                    className="text-xs font-bold text-red-600 hover:underline cursor-pointer">
                    Remove
                  </button>
                )}
              </div>
            )}
          </div>
          <p className="text-[10px] text-gray-400 mt-2">WebP only, 550KB max, 16:9.</p>
        </div>
      </div>
    </section>
  );
}
