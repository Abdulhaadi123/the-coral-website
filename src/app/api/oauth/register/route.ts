// OAuth Dynamic Client Registration (RFC 7591), restricted to Claude's return addresses.
import { oauthFailure, oauthJson, readLimitedText } from '@/lib/automation/http';
import { OAuthError, registerClient } from '@/lib/automation/oauth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const text = await readLimitedText(req, 10_000);
    if (text === null) throw new OAuthError('invalid_client_metadata', 'The request is too large.', 413);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      throw new OAuthError('invalid_client_metadata', 'Send the registration as JSON.');
    }
    return oauthJson(await registerClient(body), 201);
  } catch (err) {
    return oauthFailure(err);
  }
}
