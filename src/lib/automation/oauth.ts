/*
 * The sign-in that lets Claude connect to this site: a small OAuth 2.1 authorisation server for
 * the one connector, following the MCP authorisation spec and Claude's connector requirements.
 *
 *   - Public clients with PKCE (S256) only; clients register themselves (RFC 7591), but ONLY with
 *     Claude's callback addresses or an app on the user's own computer, so nobody else can register
 *     a look-alike that would receive a code.
 *   - Only a signed-in Super Admin can approve a connection.
 *   - Codes are single-use and short-lived; refresh tokens rotate, and re-use of an old one
 *     disconnects. Only SHA-256 hashes are stored.
 *   - Every request re-checks that the connection is not revoked and its approver is still an
 *     active Super Admin.
 */
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import prisma from '@/lib/db';
import { logAutomation } from './log';
import { connectorUrl, publicBaseUrl } from './urls';

export const OAUTH_SCOPE = 'blog';

const CODE_TTL_MS = 5 * 60_000;
const ACCESS_TTL_SECONDS = 60 * 60;
const REFRESH_TTL_MS = 90 * 24 * 60 * 60_000;
/** A client that retries a refresh within this window is not treated as a stolen token. */
const ROTATION_GRACE_MS = 30_000;
const MAX_UNUSED_REGISTRATIONS_PER_HOUR = 40;

const HOSTED_CALLBACKS = ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'];

export class OAuthError extends Error {
  constructor(
    public error: string,
    description: string,
    public status: number = 400
  ) {
    super(description);
    this.name = 'OAuthError';
  }
}

const newSecret = (prefix: string) => `${prefix}_${randomBytes(32).toString('base64url')}`;
export const hashSecret = (value: string) => createHash('sha256').update(value).digest('hex');

function sameString(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/* ── Redirect addresses ───────────────────────────────────────────────────── */

/** An app on the user's own computer (Claude Code): http://localhost:<any port>/callback. */
function loopback(uri: string): URL | null {
  try {
    const url = new URL(uri);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    const plain = !url.username && !url.password && !url.search && !url.hash;
    return url.protocol === 'http:' && local && url.pathname === '/callback' && plain ? url : null;
  } catch {
    return null;
  }
}

export function isAllowedRedirectUri(uri: string): boolean {
  return HOSTED_CALLBACKS.includes(uri) || loopback(uri) !== null;
}

/** Exact match, except that an app on the user's computer may use a different port each time. */
export function redirectMatches(registered: string[], given: string): boolean {
  if (registered.includes(given)) return true;
  const wanted = loopback(given);
  if (!wanted) return false;
  return registered.some((uri) => loopback(uri)?.hostname === wanted.hostname);
}

export const isLoopbackRedirect = (uri: string) => loopback(uri) !== null;

/* ── Discovery documents ──────────────────────────────────────────────────── */

export function protectedResourceMetadata() {
  return {
    resource: connectorUrl(),
    authorization_servers: [publicBaseUrl()],
    scopes_supported: [OAUTH_SCOPE],
    bearer_methods_supported: ['header'],
    resource_name: 'The Coral Room Blog',
  };
}

export function authorizationServerMetadata() {
  const base = publicBaseUrl();
  return {
    issuer: base,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/api/oauth/token`,
    registration_endpoint: `${base}/api/oauth/register`,
    revocation_endpoint: `${base}/api/oauth/revoke`,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [OAUTH_SCOPE],
    authorization_response_iss_parameter_supported: true,
  };
}

/* ── Client registration ──────────────────────────────────────────────────── */

export async function registerClient(body: unknown) {
  const input = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const uris = input.redirect_uris;
  if (!Array.isArray(uris) || uris.length === 0 || uris.length > 5 || !uris.every((u) => typeof u === 'string')) {
    throw new OAuthError('invalid_redirect_uri', 'Send 1 to 5 redirect_uris.');
  }
  if (!(uris as string[]).every(isAllowedRedirectUri)) {
    throw new OAuthError('invalid_redirect_uri', 'Only Claude can connect to this website.');
  }
  const grants = input.grant_types;
  if (Array.isArray(grants) && !grants.includes('authorization_code')) {
    throw new OAuthError('invalid_client_metadata', 'Only the authorization_code grant is supported.');
  }

  const hourAgo = new Date(Date.now() - 60 * 60_000);
  const dayAgo = new Date(Date.now() - 24 * 60 * 60_000);
  // Registrations nobody ever approved are clutter; clear old ones and cap new ones.
  await prisma.automationClient.deleteMany({ where: { createdAt: { lt: dayAgo }, grants: { none: {} } } });
  const unused = await prisma.automationClient.count({ where: { createdAt: { gt: hourAgo }, grants: { none: {} } } });
  if (unused >= MAX_UNUSED_REGISTRATIONS_PER_HOUR) {
    throw new OAuthError('temporarily_unavailable', 'Too many registrations. Try again later.', 429);
  }

  const name =
    typeof input.client_name === 'string' && input.client_name.trim()
      ? input.client_name.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 80)
      : 'MCP client';
  const client = await prisma.automationClient.create({
    data: { id: `mcp_${randomBytes(18).toString('base64url')}`, name, redirectUris: uris as string[] },
  });

  return {
    client_id: client.id,
    client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
    client_name: client.name,
    redirect_uris: client.redirectUris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
    scope: OAUTH_SCOPE,
  };
}

/* ── Authorisation request (the consent screen) ───────────────────────────── */

export interface AuthorizeRequest {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  resource: string;
}

export type AuthorizeCheck =
  | { kind: 'ok'; request: AuthorizeRequest; clientName: string }
  /** The request cannot be trusted enough to send the browser back anywhere. */
  | { kind: 'refuse'; message: string }
  /** The caller is genuine but asked for something wrong: return the error to it. */
  | { kind: 'return'; location: string };

export function redirectBack(redirectUri: string, params: Record<string, string>): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
  url.searchParams.set('iss', publicBaseUrl());
  return url.toString();
}

const sameResource = (given: string) => given.replace(/\/+$/, '') === connectorUrl();

export async function checkAuthorizeRequest(get: (name: string) => string): Promise<AuthorizeCheck> {
  const clientId = get('client_id');
  const redirectUri = get('redirect_uri');
  if (!clientId || !redirectUri) return { kind: 'refuse', message: 'This connection link is incomplete.' };

  const client = await prisma.automationClient.findUnique({ where: { id: clientId } });
  if (!client) {
    return { kind: 'refuse', message: 'This app is not registered, or its registration expired. Start again from Claude.' };
  }
  if (!redirectMatches(client.redirectUris, redirectUri) || !isAllowedRedirectUri(redirectUri)) {
    return { kind: 'refuse', message: 'The return address does not match this app.' };
  }

  const state = get('state');
  if (state.length > 2048) return { kind: 'refuse', message: 'This connection link is not valid.' };
  const back = (error: string, description: string): AuthorizeCheck => ({
    kind: 'return',
    location: redirectBack(redirectUri, { error, error_description: description, state }),
  });

  if (get('response_type') !== 'code') return back('unsupported_response_type', 'Only the code flow is supported.');
  const codeChallenge = get('code_challenge');
  if (get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) {
    return back('invalid_request', 'PKCE with S256 is required.');
  }
  const resource = get('resource');
  if (resource && !sameResource(resource)) return back('invalid_target', `The resource must be ${connectorUrl()}`);
  const scopes = get('scope').split(/\s+/).filter(Boolean);
  if (scopes.some((s) => s !== OAUTH_SCOPE && s !== 'offline_access')) {
    return back('invalid_scope', `Only the "${OAUTH_SCOPE}" scope is available.`);
  }

  return {
    kind: 'ok',
    clientName: client.name,
    request: { clientId, redirectUri, state, codeChallenge, resource: connectorUrl() },
  };
}

export async function issueAuthorizationCode(request: AuthorizeRequest, adminId: string): Promise<string> {
  await prisma.automationAuthCode.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 60 * 60_000) } } });
  const code = newSecret('crc');
  await prisma.automationAuthCode.create({
    data: {
      codeHash: hashSecret(code),
      clientId: request.clientId,
      adminId,
      redirectUri: request.redirectUri,
      codeChallenge: request.codeChallenge,
      scope: OAUTH_SCOPE,
      resource: request.resource,
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  });
  return code;
}

/* ── Tokens ───────────────────────────────────────────────────────────────── */

async function approverStillAllowed(adminId: string) {
  const admin = await prisma.admin.findUnique({ where: { id: adminId } });
  return admin && admin.active && admin.role === 'super' ? admin : null;
}

async function issueTokenPair(grantId: string) {
  const access = newSecret('cra');
  const refresh = newSecret('crr');
  await prisma.automationToken.createMany({
    data: [
      { tokenHash: hashSecret(access), grantId, kind: 'access', expiresAt: new Date(Date.now() + ACCESS_TTL_SECONDS * 1000) },
      { tokenHash: hashSecret(refresh), grantId, kind: 'refresh', expiresAt: new Date(Date.now() + REFRESH_TTL_MS) },
    ],
  });
  return {
    access_token: access,
    token_type: 'Bearer',
    expires_in: ACCESS_TTL_SECONDS,
    refresh_token: refresh,
    scope: OAUTH_SCOPE,
  };
}

export async function revokeGrant(grantId: string, by: string): Promise<boolean> {
  const done = await prisma.automationGrant.updateMany({
    where: { id: grantId, revokedAt: null },
    data: { revokedAt: new Date(), revokedBy: by },
  });
  await prisma.automationToken.deleteMany({ where: { grantId } });
  return done.count > 0;
}

const badGrant = (why: string) => new OAuthError('invalid_grant', why);

export async function exchangeAuthorizationCode(params: {
  code: string;
  clientId: string;
  redirectUri: string;
  codeVerifier: string;
  resource: string;
}) {
  const row = await prisma.automationAuthCode.findUnique({ where: { codeHash: hashSecret(params.code) } });
  if (!row || row.clientId !== params.clientId) throw badGrant('The authorization code is not valid.');
  if (row.usedAt) {
    // A code used twice may have been stolen: cut off whatever the first use produced.
    if (row.grantId) await revokeGrant(row.grantId, 'security: authorization code used twice');
    throw badGrant('The authorization code was already used.');
  }
  if (row.expiresAt.getTime() < Date.now()) throw badGrant('The authorization code has expired.');
  if (row.redirectUri !== params.redirectUri) throw badGrant('redirect_uri does not match.');
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(params.codeVerifier)) throw badGrant('code_verifier is not valid.');
  const challenge = createHash('sha256').update(params.codeVerifier).digest('base64url');
  if (!sameString(challenge, row.codeChallenge)) throw badGrant('PKCE check failed.');
  if (params.resource && params.resource.replace(/\/+$/, '') !== row.resource) {
    throw new OAuthError('invalid_target', 'resource does not match the authorization.');
  }
  const admin = await approverStillAllowed(row.adminId);
  if (!admin) throw badGrant('The person who approved this connection can no longer approve it.');

  const claimed = await prisma.automationAuthCode.updateMany({
    where: { codeHash: row.codeHash, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claimed.count === 0) throw badGrant('The authorization code was already used.');

  const grant = await prisma.automationGrant.create({
    data: { clientId: row.clientId, adminId: row.adminId, scope: row.scope, resource: row.resource },
    include: { client: true },
  });
  await prisma.automationAuthCode.update({ where: { codeHash: row.codeHash }, data: { grantId: grant.id } });
  await logAutomation({ actorType: 'admin', actor: admin.name, action: 'connect', detail: `Connected "${grant.client.name}".` });
  return issueTokenPair(grant.id);
}

export async function refreshAccessToken(params: { refreshToken: string; clientId: string; resource: string }) {
  const row = await prisma.automationToken.findUnique({
    where: { tokenHash: hashSecret(params.refreshToken) },
    include: { grant: true },
  });
  if (!row || row.kind !== 'refresh' || row.grant.clientId !== params.clientId) {
    throw badGrant('The refresh token is not valid.');
  }
  if (row.grant.revokedAt) throw badGrant('This connection was disconnected.');
  if (row.usedAt) {
    if (Date.now() - row.usedAt.getTime() > ROTATION_GRACE_MS) {
      await revokeGrant(row.grantId, 'security: old refresh token used again');
    }
    throw badGrant('The refresh token was already used.');
  }
  if (row.expiresAt.getTime() < Date.now()) throw badGrant('The refresh token has expired. Connect again.');
  if (params.resource && params.resource.replace(/\/+$/, '') !== row.grant.resource) {
    throw new OAuthError('invalid_target', 'resource does not match the connection.');
  }
  if (!(await approverStillAllowed(row.grant.adminId))) {
    throw badGrant('The person who approved this connection can no longer approve it.');
  }

  const claimed = await prisma.automationToken.updateMany({
    where: { tokenHash: row.tokenHash, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claimed.count === 0) throw badGrant('The refresh token was already used.');

  await prisma.automationToken.deleteMany({
    where: { grantId: row.grantId, kind: 'access', expiresAt: { lt: new Date() } },
  });
  return issueTokenPair(row.grantId);
}

/** RFC 7009: giving back either token disconnects. Unknown tokens are ignored. */
export async function revokeByToken(token: string, clientId: string): Promise<void> {
  const row = await prisma.automationToken.findUnique({
    where: { tokenHash: hashSecret(token) },
    include: { grant: { include: { client: true } } },
  });
  if (!row || row.grant.clientId !== clientId) return;
  if (await revokeGrant(row.grantId, 'the connected app')) {
    await logAutomation({ actorType: 'claude', actor: row.grant.client.name, action: 'disconnect', detail: 'Disconnected from the app.' });
  }
}

export interface ConnectorIdentity {
  grantId: string;
  clientId: string;
  clientName: string;
}

/** Who a request to the connector is, or null if its token is not (or no longer) good. */
export async function authenticateAccessToken(token: string): Promise<ConnectorIdentity | null> {
  const row = await prisma.automationToken.findUnique({
    where: { tokenHash: hashSecret(token) },
    include: { grant: { include: { client: true } } },
  });
  if (!row || row.kind !== 'access' || row.expiresAt.getTime() < Date.now()) return null;
  const { grant } = row;
  if (grant.revokedAt || grant.resource !== connectorUrl()) return null;
  if (!(await approverStillAllowed(grant.adminId))) return null;

  if (!grant.lastUsedAt || Date.now() - grant.lastUsedAt.getTime() > 60_000) {
    await prisma.automationGrant.update({ where: { id: grant.id }, data: { lastUsedAt: new Date() } });
  }
  return { grantId: grant.id, clientId: grant.clientId, clientName: grant.client.name };
}

export async function listConnections() {
  const grants = await prisma.automationGrant.findMany({
    where: { revokedAt: null },
    include: {
      client: true,
      tokens: { where: { kind: 'refresh', usedAt: null, expiresAt: { gt: new Date() } }, select: { tokenHash: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  const admins = await prisma.admin.findMany({
    where: { id: { in: grants.map((g) => g.adminId) } },
    select: { id: true, name: true, active: true, role: true },
  });
  const byId = new Map(admins.map((a) => [a.id, a]));

  return grants.map((grant) => {
    const admin = byId.get(grant.adminId);
    const first = grant.client.redirectUris[0] ?? '';
    const working = grant.tokens.length > 0 && Boolean(admin?.active) && admin?.role === 'super';
    return {
      id: grant.id,
      appName: grant.client.name,
      returnsTo: isLoopbackRedirect(first) ? 'an app on a computer' : new URL(first).host,
      approvedBy: admin?.name ?? 'a removed user',
      connectedAt: grant.createdAt.toISOString(),
      lastUsedAt: grant.lastUsedAt?.toISOString() ?? null,
      working,
    };
  });
}
