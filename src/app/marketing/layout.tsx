import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata('/marketing');
}

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
