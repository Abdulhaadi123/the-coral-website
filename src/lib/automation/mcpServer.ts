/*
 * A stateless Model Context Protocol server (tools only, plain JSON replies) over Streamable HTTP.
 *
 * It speaks two generations of the protocol, because Claude's connector docs do not say which one
 * its client uses:
 *   - current, 2026-07-28: no handshake; every request carries its version in params._meta and
 *     mirrors it in headers; server/discover replaces initialize.
 *   - earlier, 2025-03-26 / 2025-06-18 / 2025-11-25: initialize, then plain requests.
 * Nothing is remembered between requests, and no session id is ever issued.
 */
import { AutomationError, type ClaudeActor } from './posts';
import { MCP_TOOLS, WRITE_TOOLS } from './mcpTools';
import { logAutomation } from './log';

export const MODERN_VERSION = '2026-07-28';
export const LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];

const SERVER_INFO = { name: 'coral-room-blog', title: 'The Coral Room Blog', version: '1.0.0' };
const META = 'io.modelcontextprotocol/';

const INSTRUCTIONS = `This connector publishes articles to The Coral Room's blog.
1. Call get_publishing_context first.
2. Call list_blog_posts before choosing topics, so nothing is repeated.
3. Send finished articles with create_blog_post. Ask the user when to publish if they have not said.
4. Report the returned status honestly. "pending" means a person still has to approve it on the website.
5. Images never hold a post up. A cover is optional: send coverImageUrl (a direct https link you really have), coverImageBase64 (the picture file as base64) or coverImageSvg (an SVG you draw yourself); with none, the post gets the default cover. Pictures can also go inside the article as <img> or an inline <svg>, always with alt text.
6. Send the article's structured data in "schema" whenever the brief includes it, and a FAQPage whenever the article has a FAQ section. Never send BlogPosting: the website adds it to every post automatically and keeps it up to date. When a post goes live, its page, the sitemap and Google Search Console are refreshed automatically.
7. Never invent facts, statistics, client names, awards or certifications about the business.`;

export interface McpHeaders {
  protocolVersion: string | null;
  method: string | null;
  name: string | null;
}

export interface McpReply {
  status: number;
  /** null = no body (an accepted notification). */
  body: Record<string, unknown> | null;
}

type Id = string | number | null;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const success = (id: Id, result: Record<string, unknown>): McpReply => ({ status: 200, body: { jsonrpc: '2.0', id, result } });

export const rpcError = (id: Id, code: number, message: string, status = 200, data?: unknown): McpReply => ({
  status,
  body: { jsonrpc: '2.0', id, error: { code, message, ...(data === undefined ? {} : { data }) } },
});

const ACCEPTED: McpReply = { status: 202, body: null };

const toolList = () =>
  MCP_TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({ name, title, description, inputSchema, annotations }));

async function callTool(params: Record<string, unknown>, actor: ClaudeActor): Promise<Record<string, unknown> | 'unknown' | 'bad'> {
  const tool = MCP_TOOLS.find((t) => t.name === params.name);
  if (!tool) return 'unknown';
  const args = params.arguments ?? {};
  if (!isObject(args)) return 'bad';

  try {
    const data = await tool.run(args, actor);
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
      structuredContent: data,
      isError: false,
    };
  } catch (err) {
    const expected = err instanceof AutomationError;
    if (!expected) console.error(`[mcp] tool ${tool.name} failed:`, err);
    const message = expected
      ? (err as Error).message
      : 'The website could not complete this. Check with list_blog_posts before trying again.';
    if (WRITE_TOOLS.has(tool.name)) {
      await logAutomation({
        actorType: 'claude',
        actor: actor.name,
        action:
          tool.name === 'create_blog_post' ? 'create_post' : tool.name === 'update_cover_image' ? 'update_cover' : 'update_post',
        postSlug: typeof args.slug === 'string' ? args.slug.slice(0, 120) : '',
        postId: typeof args.id === 'string' ? args.id.slice(0, 60) : '',
        ok: false,
        detail: message,
      });
    }
    // Tool failures go back as results, so Claude can read the reason and fix the request.
    return { content: [{ type: 'text', text: message }], isError: true };
  }
}

/** Header values that are not safe as plain text arrive as =?base64?...?= */
function decodeHeader(value: string | null): string | null {
  const m = value && /^=\?base64\?([A-Za-z0-9+/=]*)\?=$/.exec(value);
  return m ? Buffer.from(m[1], 'base64').toString('utf8') : value;
}

async function handleModern(
  id: Id,
  method: string,
  params: Record<string, unknown>,
  headers: McpHeaders,
  isNotification: boolean,
  actor: ClaudeActor
): Promise<McpReply> {
  const meta = isObject(params._meta) ? params._meta : {};
  const version = meta[`${META}protocolVersion`];

  if (!headers.protocolVersion) return rpcError(id, -32020, 'The MCP-Protocol-Version header is required.', 400);
  if (typeof version !== 'string') {
    if (isNotification) return ACCEPTED;
    return rpcError(id, -32602, `params._meta["${META}protocolVersion"] is required.`, 400);
  }
  if (headers.protocolVersion !== version) {
    return rpcError(id, -32020, 'The MCP-Protocol-Version header does not match the request.', 400);
  }
  if (version !== MODERN_VERSION) {
    return rpcError(id, -32022, 'Unsupported protocol version.', 400, {
      supported: [MODERN_VERSION, ...LEGACY_VERSIONS],
      requested: version,
    });
  }
  if (isNotification) return ACCEPTED;
  if (!isObject(meta[`${META}clientCapabilities`])) {
    return rpcError(id, -32602, `params._meta["${META}clientCapabilities"] is required.`, 400);
  }
  if (headers.method !== method) return rpcError(id, -32020, 'The Mcp-Method header is missing or does not match.', 400);
  if (method === 'tools/call' && decodeHeader(headers.name) !== params.name) {
    return rpcError(id, -32020, 'The Mcp-Name header is missing or does not match.', 400);
  }

  const complete = (result: Record<string, unknown>) =>
    success(id, { resultType: 'complete', ...result, _meta: { [`${META}serverInfo`]: SERVER_INFO } });

  switch (method) {
    case 'server/discover':
      return complete({
        supportedVersions: [MODERN_VERSION],
        capabilities: { tools: {} },
        instructions: INSTRUCTIONS,
        ttlMs: 300_000,
        cacheScope: 'private',
      });
    case 'tools/list':
      return complete({ tools: toolList(), ttlMs: 300_000, cacheScope: 'private' });
    case 'tools/call': {
      const result = await callTool(params, actor);
      if (result === 'unknown') return rpcError(id, -32602, `Unknown tool: ${String(params.name)}`);
      if (result === 'bad') return rpcError(id, -32602, 'arguments must be an object.');
      return complete(result);
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`, 404);
  }
}

async function handleLegacy(
  id: Id,
  method: string,
  params: Record<string, unknown>,
  headers: McpHeaders,
  isNotification: boolean,
  actor: ClaudeActor
): Promise<McpReply> {
  if (method !== 'initialize' && headers.protocolVersion && !LEGACY_VERSIONS.includes(headers.protocolVersion)) {
    return rpcError(id, -32000, `Unsupported protocol version: ${headers.protocolVersion}`, 400);
  }
  if (isNotification) return ACCEPTED;

  switch (method) {
    case 'initialize': {
      const wanted = params.protocolVersion;
      return success(id, {
        protocolVersion: typeof wanted === 'string' && LEGACY_VERSIONS.includes(wanted) ? wanted : LEGACY_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case 'ping':
      return success(id, {});
    case 'tools/list':
      return success(id, { tools: toolList() });
    case 'tools/call': {
      const result = await callTool(params, actor);
      if (result === 'unknown') return rpcError(id, -32602, `Unknown tool: ${String(params.name)}`);
      if (result === 'bad') return rpcError(id, -32602, 'arguments must be an object.');
      return success(id, result);
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

export async function handleMcpMessage(message: unknown, headers: McpHeaders, actor: ClaudeActor): Promise<McpReply> {
  if (!isObject(message) || message.jsonrpc !== '2.0') {
    return rpcError(null, -32600, 'Send one JSON-RPC 2.0 message per request.', 400);
  }
  // A reply to a request: this server never sends any, so there is nothing to do with it.
  if (message.method === undefined && ('result' in message || 'error' in message)) return ACCEPTED;
  if (typeof message.method !== 'string') return rpcError(null, -32600, 'The message has no method.', 400);

  const isNotification = !('id' in message);
  const rawId = message.id;
  const id: Id = typeof rawId === 'string' || typeof rawId === 'number' ? rawId : null;
  const params = isObject(message.params) ? message.params : {};
  const meta = isObject(params._meta) ? params._meta : {};
  const modern = typeof meta[`${META}protocolVersion`] === 'string' || headers.protocolVersion === MODERN_VERSION;

  return modern
    ? handleModern(id, message.method, params, headers, isNotification, actor)
    : handleLegacy(id, message.method, params, headers, isNotification, actor);
}
