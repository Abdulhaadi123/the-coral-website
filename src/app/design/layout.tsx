import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata('/design');
}

export default function DesignLayout({ children }: { children: React.ReactNode }) {
  return children;
}
