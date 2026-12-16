import type { Metadata } from 'next';
import { pageTitle } from '@/lib/searchTitle';
import { buildPageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  // A title that only repeats the page's headline gets the brand added.
  return buildPageMetadata('/fourth-dimension-framework', (t) =>
    pageTitle(t, 'The Fourth Dimension™ Framework')
  );
}

export default function FourthDimensionFrameworkLayout({ children }: { children: React.ReactNode }) {
  return children;
}
