/* Small request/response helpers for the connector, OAuth and automation admin routes. */
import { NextResponse } from 'next/server';
import { OAuthError } from './oauth';
import { AutomationError } from './posts';

export const NO_STORE = { 'Cache-Control': 'no-store', Pragma: 'no-cache' } as const;

export function oauthJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export function oauthFailure(err: unknown) {
  if (err instanceof OAuthError) {
    return oauthJson({ error: err.error, error_description: err.message }, err.status);
  }
  console.error('[automation] sign-in request failed:', err);
  return oauthJson({ error: 'server_error', error_description: 'Something went wrong. Try again.' }, 500);
}

/** The request body as text, refusing anything unreasonably large. null = too large. */
export async function readLimitedText(req: Request, maxBytes: number): Promise<string | null> {
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > maxBytes) return null;
  const text = await req.text();
  return Buffer.byteLength(text) > maxBytes ? null : text;
}

export async function readOAuthForm(req: Request): Promise<(name: string) => string> {
  const type = req.headers.get('content-type') || '';
  if (!type.toLowerCase().startsWith('application/x-www-form-urlencoded')) {
    throw new OAuthError('invalid_request', 'Send the request as application/x-www-form-urlencoded.');
  }
  const text = await readLimitedText(req, 16_000);
  if (text === null) throw new OAuthError('invalid_request', 'The request is too large.', 413);
  const params = new URLSearchParams(text);
  return (name) => params.get(name) ?? '';
}

export function automationFailure(err: unknown, fallback: string) {
  if (err instanceof AutomationError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  }
  console.error('[automation]', fallback, err);
  return NextResponse.json({ error: fallback }, { status: 500 });
}
