// OAuth token endpoint: exchanges an authorisation code, or rotates a refresh token.
import { oauthFailure, oauthJson, readOAuthForm } from '@/lib/automation/http';
import { exchangeAuthorizationCode, OAuthError, refreshAccessToken } from '@/lib/automation/oauth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const field = await readOAuthForm(req);
    const clientId = field('client_id');
    if (!clientId) throw new OAuthError('invalid_client', 'client_id is required.', 401);

    switch (field('grant_type')) {
      case 'authorization_code':
        return oauthJson(
          await exchangeAuthorizationCode({
            code: field('code'),
            clientId,
            redirectUri: field('redirect_uri'),
            codeVerifier: field('code_verifier'),
            resource: field('resource'),
          })
        );
      case 'refresh_token':
        return oauthJson(
          await refreshAccessToken({ refreshToken: field('refresh_token'), clientId, resource: field('resource') })
        );
      default:
        throw new OAuthError('unsupported_grant_type', 'Use authorization_code or refresh_token.');
    }
  } catch (err) {
    return oauthFailure(err);
  }
}
