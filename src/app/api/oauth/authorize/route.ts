// The Allow / Cancel buttons of the consent screen (src/app/oauth/authorize/page.tsx).
import { NextResponse } from 'next/server';
import { getCurrentAdmin } from '@/lib/access';
import { isSuper } from '@/lib/permissions';
import { NO_STORE, oauthFailure, readOAuthForm } from '@/lib/automation/http';
import { checkAuthorizeRequest, issueAuthorizationCode, OAuthError, redirectBack } from '@/lib/automation/oauth';
import { publicBaseUrl } from '@/lib/automation/urls';

export const dynamic = 'force-dynamic';

/** Only this site's own consent page may submit here (cross-site request forgery guard). */
function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin') return false;
  try {
    const url = new URL(origin);
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
    return url.origin === new URL(publicBaseUrl()).origin || url.host === host;
  } catch {
    return false;
  }
}

const goTo = (location: string) => new NextResponse(null, { status: 303, headers: { ...NO_STORE, Location: location } });

export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) throw new OAuthError('access_denied', 'This request did not come from this website.', 403);
    const field = await readOAuthForm(req);

    const check = await checkAuthorizeRequest(field);
    if (check.kind === 'refuse') throw new OAuthError('invalid_request', check.message);
    if (check.kind === 'return') return goTo(check.location);
    const { redirectUri, state } = check.request;

    if (field('decision') !== 'allow') {
      return goTo(redirectBack(redirectUri, { error: 'access_denied', error_description: 'The request was cancelled.', state }));
    }

    const admin = await getCurrentAdmin();
    if (!admin) throw new OAuthError('access_denied', 'Sign in again, then restart the connection from Claude.', 401);
    if (!isSuper(admin)) throw new OAuthError('access_denied', 'Only a Super Admin can connect an app.', 403);

    const code = await issueAuthorizationCode(check.request, admin.id);
    return goTo(redirectBack(redirectUri, { code, state }));
  } catch (err) {
    return oauthFailure(err);
  }
}
