import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata('/seo-search-visibility');
}

export default function SeoSearchVisibilityLayout({ children }: { children: React.ReactNode }) {
  return children;
}
