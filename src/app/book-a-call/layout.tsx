import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata('/book-a-call');
}

export default function BookACallLayout({ children }: { children: React.ReactNode }) {
  return children;
}
