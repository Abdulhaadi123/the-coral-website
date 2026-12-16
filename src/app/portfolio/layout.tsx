import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata('/portfolio');
}

export default function PortfolioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
