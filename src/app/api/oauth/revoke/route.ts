// OAuth token revocation (RFC 7009). Always answers 200 for a well-formed request.
import { NO_STORE, oauthFailure, readOAuthForm } from '@/lib/automation/http';
import { revokeByToken } from '@/lib/automation/oauth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const field = await readOAuthForm(req);
    await revokeByToken(field('token'), field('client_id'));
    return new Response(null, { status: 200, headers: NO_STORE });
  } catch (err) {
    return oauthFailure(err);
  }
}
