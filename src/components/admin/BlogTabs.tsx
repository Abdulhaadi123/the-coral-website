'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bot, Newspaper } from 'lucide-react';

/** "All posts | Automation", with the number of posts waiting for review. */
export default function BlogTabs({ waiting }: { waiting?: number }) {
  const pathname = usePathname();
  const [count, setCount] = useState<number | null>(null);
  const controlled = waiting !== undefined;

  useEffect(() => {
    if (controlled) return;
    let alive = true;
    fetch('/api/admin/automation?summary=1', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => alive && data && setCount(data.waiting))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [controlled]);

  const shown = controlled ? waiting! : count ?? 0;
  const tabs = [
    { href: '/admin/blog', label: 'All posts', icon: Newspaper, badge: 0 },
    { href: '/admin/blog/automation', label: 'Automation', icon: Bot, badge: shown },
  ];

  return (
    <nav className="flex gap-1.5 p-1 bg-white border border-gray-200 rounded-full self-start shadow-sm">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-colors ${
              active ? 'bg-[#111827] text-white' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#9FE66F]' : 'text-gray-400'}`} />
            {tab.label}
            {tab.badge > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center">
                {tab.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
