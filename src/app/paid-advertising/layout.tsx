import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata('/paid-advertising');
}

export default function PaidAdvertisingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
