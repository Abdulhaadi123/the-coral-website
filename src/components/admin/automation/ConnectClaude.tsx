'use client';

import React, { useState } from 'react';
import { Check, Copy, Link2, Loader2, Plug } from 'lucide-react';
import { formatWhen } from '@/components/admin/ReviewActions';
import { cardClass, type Connection, type Notify, type Overview } from './types';

export default function ConnectClaude({ data, onChanged, notify }: { data: Overview; onChanged: () => Promise<void>; notify: Notify }) {
  const [copied, setCopied] = useState(false);
  const [removing, setRemoving] = useState('');
  const local = /\/\/(localhost|127\.0\.0\.1)/.test(data.connectorUrl);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data.connectorUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('Could not copy. Select the address and copy it by hand.', 'error');
    }
  };

  const disconnect = async (connection: Connection) => {
    if (!confirm(`Disconnect "${connection.appName}"? It will stop working at once.`)) return;
    setRemoving(connection.id);
    try {
      const res = await fetch(`/api/admin/automation/connections/${connection.id}`, { method: 'DELETE' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not disconnect.');
      notify('Disconnected.');
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not disconnect.', 'error');
    } finally {
      setRemoving('');
    }
  };

  return (
    <section className={`${cardClass} flex flex-col gap-4`}>
      <div>
        <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
          <Plug className="w-4 h-4 text-[#467923]" /> Connect Claude
        </h2>
        <p className="text-xs text-gray-500 mt-1">
          In Claude, add a custom connector with this address, then sign in here as a Super Admin and press Allow. No password
          or key is ever typed into Claude.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <code className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-800 break-all">
          {data.connectorUrl}
        </code>
        <button type="button" onClick={copy}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#111827] text-white cursor-pointer shrink-0">
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy address'}
        </button>
      </div>
      {local && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
          This is a local test address. Claude can only connect to the live website.
        </p>
      )}

      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Connected apps</h3>
        {data.connections.length === 0 ? (
          <p className="text-sm text-gray-500 mt-2">No app is connected.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {data.connections.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl border border-gray-200">
                <Link2 className="w-4 h-4 text-gray-400 shrink-0" />
                <div className="flex-1 min-w-[180px]">
                  <p className="text-sm font-bold text-[#111827] break-words">
                    {c.appName}
                    {!c.working && (
                      <span className="ml-2 text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
                        Needs reconnecting
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Returns to {c.returnsTo} · approved by {c.approvedBy} on {formatWhen(c.connectedAt)} ·{' '}
                    {c.lastUsedAt ? `last used ${formatWhen(c.lastUsedAt)}` : 'not used yet'}
                  </p>
                </div>
                {data.canManage && (
                  <button type="button" disabled={removing === c.id} onClick={() => disconnect(c)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold text-red-600 border border-red-200 hover:bg-red-50 disabled:opacity-50 cursor-pointer">
                    {removing === c.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Disconnect
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
