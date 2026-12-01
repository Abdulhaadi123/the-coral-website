import { SITE_URL } from '@/lib/site';

/**
 * The site's public address as the connector knows it. It must be exactly what is typed into
 * Claude, so it comes from configuration, never from the request's Host header.
 * AUTOMATION_PUBLIC_URL overrides it (local testing, or a different public domain).
 */
export function publicBaseUrl(): string {
  return (process.env.AUTOMATION_PUBLIC_URL || SITE_URL).replace(/\/+$/, '');
}

export const connectorUrl = () => `${publicBaseUrl()}/api/mcp`;
export const postPublicUrl = (slug: string) => `${publicBaseUrl()}/journal/${slug}`;
export const postReviewUrl = (id: string) => `${publicBaseUrl()}/admin/blog/${id}/preview`;
