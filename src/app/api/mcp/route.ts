/*
 * The connector Claude talks to: <site>/api/mcp. Every request needs an access token from the
 * site's own sign-in (src/lib/automation/oauth.ts); the admin login cookie is not accepted here.
 */
import { NextResponse } from 'next/server';
import { NO_STORE, readLimitedText } from '@/lib/automation/http';
import { authenticateAccessToken, OAUTH_SCOPE } from '@/lib/automation/oauth';
import { handleMcpMessage, rpcError, type McpReply } from '@/lib/automation/mcpServer';
import { publicBaseUrl } from '@/lib/automation/urls';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Room for an article plus a few pictures sent inside the request (base64 is a third larger than
// the file). Only a signed-in connector reaches this far, and nginx stops anything over 12 MB.
const MAX_BODY_BYTES = 8_000_000;
const CLAUDE_ORIGINS = ['https://claude.ai', 'https://claude.com'];

const send = ({ status, body }: McpReply) =>
  body === null
    ? new NextResponse(null, { status, headers: NO_STORE })
    : NextResponse.json(body, { status, headers: NO_STORE });

/** Browsers send Origin; it must be this site or Claude (guards against DNS rebinding). */
function originAllowed(origin: string | null): boolean {
  return !origin || CLAUDE_ORIGINS.includes(origin) || origin === new URL(publicBaseUrl()).origin;
}

/** The 401 that tells Claude where to sign in. */
function unauthorized(hadToken: boolean) {
  const metadata = `${publicBaseUrl()}/.well-known/oauth-protected-resource/api/mcp`;
  const parts = [`resource_metadata="${metadata}"`, `scope="${OAUTH_SCOPE}"`];
  if (hadToken) parts.unshift('error="invalid_token"');
  return NextResponse.json(
    { error: hadToken ? 'invalid_token' : 'unauthorized', error_description: 'Sign in to use this connector.' },
    { status: 401, headers: { ...NO_STORE, 'WWW-Authenticate': `Bearer ${parts.join(', ')}` } }
  );
}

export async function POST(req: Request) {
  try {
    if (!originAllowed(req.headers.get('origin'))) return send(rpcError(null, -32600, 'Origin not allowed.', 403));

    const token = /^Bearer\s+(\S+)$/i.exec(req.headers.get('authorization') ?? '')?.[1];
    if (!token) return unauthorized(false);
    const identity = await authenticateAccessToken(token);
    if (!identity) return unauthorized(true);

    const text = await readLimitedText(req, MAX_BODY_BYTES);
    if (text === null) return send(rpcError(null, -32600, 'The request is too large.', 413));
    let message: unknown;
    try {
      message = JSON.parse(text);
    } catch {
      return send(rpcError(null, -32700, 'The request is not valid JSON.', 400));
    }

    return send(
      await handleMcpMessage(
        message,
        {
          protocolVersion: req.headers.get('mcp-protocol-version'),
          method: req.headers.get('mcp-method'),
          name: req.headers.get('mcp-name'),
        },
        { clientId: identity.clientId, name: identity.clientName }
      )
    );
  } catch (err) {
    console.error('[mcp] request failed:', err);
    return send(rpcError(null, -32603, 'Internal error.', 500));
  }
}

// This server never pushes messages and keeps no sessions, so only POST exists.
const postOnly = () => new NextResponse(null, { status: 405, headers: { ...NO_STORE, Allow: 'POST' } });
export const GET = postOnly;
export const DELETE = postOnly;
