import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata('/development');
}

export default function DevelopmentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
