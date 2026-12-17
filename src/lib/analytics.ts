/*
 * Client-side GA4 event helpers.
 *
 * Events push into window.dataLayer using the standard gtag argument tuple so
 * they work immediately (queued for gtag.js if a visitor clicks before the
 * deferred script finishes loading) and stay compatible with GTM triggers.
 */

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

function queueGtag(..._args: unknown[]): void {
  window.dataLayer = window.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
}

export function trackGaEvent(name: string, params: Record<string, string> = {}): void {
  if (typeof window === 'undefined') return;
  if (typeof window.gtag === 'function') {
    window.gtag('event', name, params);
    return;
  }
  queueGtag('event', name, params);
}
