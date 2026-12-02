// "Allow Claude to connect?" — the consent screen of the connector's sign-in.
import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { Check, ShieldCheck, TriangleAlert, X } from 'lucide-react';
import { getCurrentAdmin } from '@/lib/access';
import { isSuper } from '@/lib/permissions';
import { checkAuthorizeRequest, isLoopbackRedirect } from '@/lib/automation/oauth';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Connect to The Coral Room', robots: { index: false, follow: false } };

type SearchParams = Record<string, string | string[] | undefined>;

const PARAMS = ['client_id', 'redirect_uri', 'response_type', 'state', 'code_challenge', 'code_challenge_method', 'resource', 'scope'];

const CAN = [
  'Write blog posts, with their pictures, cover image and structured data (schema), and send them to this website',
  'Ask for a post to be published or scheduled',
  'Change its own posts while they are not live',
  'See the list of blog posts, so topics are not repeated',
];
const CANNOT = ['Delete anything', 'Change a post that is live, or one written by a person', 'See leads, users, emails or settings'];

function Card({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen w-full bg-[#0A0E1A] flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl p-7 sm:p-8 shadow-2xl">
        <Image src="/images/logo.webp" alt="The Coral Room" width={150} height={45} style={{ width: 'auto', height: '30px' }} priority />
        {children}
      </div>
    </main>
  );
}

function Problem({ title, text }: { title: string; text: string }) {
  return (
    <Card>
      <div className="mt-6 flex items-start gap-3">
        <TriangleAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <h1 className="text-lg font-bold text-[#111827]">{title}</h1>
          <p className="text-sm text-gray-600 mt-1">{text}</p>
        </div>
      </div>
    </Card>
  );
}

export default async function AuthorizePage({ searchParams }: { searchParams: SearchParams }) {
  const get = (name: string) => {
    const value = searchParams[name];
    return typeof value === 'string' ? value : '';
  };

  const check = await checkAuthorizeRequest(get);
  if (check.kind === 'refuse') return <Problem title="This connection cannot be started" text={check.message} />;
  if (check.kind === 'return') redirect(check.location);

  const admin = await getCurrentAdmin();
  if (!admin) {
    const query = new URLSearchParams();
    for (const name of PARAMS) if (get(name)) query.set(name, get(name));
    redirect(`/admin/login?next=${encodeURIComponent(`/oauth/authorize?${query.toString()}`)}`);
  }

  const { redirectUri } = check.request;
  const local = isLoopbackRedirect(redirectUri);
  const returnsTo = local ? 'an app running on this computer' : new URL(redirectUri).host;
  const allowed = isSuper(admin);

  return (
    <Card>
      <h1 className="mt-6 text-xl font-extrabold text-[#111827] tracking-tight">Connect an app to your blog?</h1>
      <p className="mt-2 text-sm text-gray-600">
        An app calling itself <strong className="text-[#111827] break-words">{check.clientName}</strong> wants to connect. After
        you decide, you will be sent back to <strong className="text-[#111827] break-all">{returnsTo}</strong>.
      </p>
      <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
        Only continue if you started this yourself, just now, from {local ? 'an app on this computer' : 'Claude'}.
      </p>

      <div className="mt-5 text-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-gray-500">It will be able to</p>
        <ul className="mt-2 space-y-1.5">
          {CAN.map((line) => (
            <li key={line} className="flex gap-2 text-gray-700">
              <Check className="w-4 h-4 text-[#467923] shrink-0 mt-0.5" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs font-bold uppercase tracking-wider text-gray-500">It will never be able to</p>
        <ul className="mt-2 space-y-1.5">
          {CANNOT.map((line) => (
            <li key={line} className="flex gap-2 text-gray-700">
              <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-5 text-xs text-gray-500 flex gap-2">
        <ShieldCheck className="w-4 h-4 text-[#467923] shrink-0" />
        <span>
          Whether posts need approval, and switching automation on or off, is controlled under Blog Posts &gt; Automation. You
          can disconnect the app there at any time.
        </span>
      </p>

      <p className="mt-4 text-xs text-gray-500">
        Signed in as <strong className="text-gray-700 break-all">{admin!.email}</strong>
      </p>

      {!allowed && (
        <p className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
          Only a Super Admin can connect an app. Ask a Super Admin to do this step.
        </p>
      )}

      <form method="post" action="/api/oauth/authorize" className="mt-5 flex flex-col sm:flex-row-reverse gap-2.5">
        {PARAMS.map((name) => (
          <input key={name} type="hidden" name={name} value={get(name)} />
        ))}
        {allowed && (
          <button
            type="submit"
            name="decision"
            value="allow"
            className="flex-1 py-3 rounded-full font-bold text-sm text-white shadow cursor-pointer hover:opacity-95"
            style={{ background: 'linear-gradient(87.41deg, #78B249 2.16%, #598323 100.81%)' }}
          >
            Allow
          </button>
        )}
        <button
          type="submit"
          name="decision"
          value="deny"
          className="flex-1 py-3 rounded-full font-bold text-sm text-gray-700 border border-gray-300 hover:bg-gray-50 cursor-pointer"
        >
          Cancel
        </button>
      </form>
    </Card>
  );
}
