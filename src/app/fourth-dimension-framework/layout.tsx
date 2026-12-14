import type { Metadata } from 'next';
import { pageTitle } from '@/lib/searchTitle';
import { getPageSeo } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPageSeo('/fourth-dimension-framework');
  // A title that only repeats the page's headline gets the brand added.
  return { title: pageTitle(seo.title, 'The Fourth Dimension™ Framework'), description: seo.description };
}

export default function FourthDimensionFrameworkLayout({ children }: { children: React.ReactNode }) {
  return children;
}
