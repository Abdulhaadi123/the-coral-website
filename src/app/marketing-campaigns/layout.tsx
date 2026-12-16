import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata('/marketing-campaigns');
}

export default function MarketingCampaignsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
