// Served at /.well-known/oauth-authorization-server (see the rewrites in next.config.js).
import { oauthJson } from '@/lib/automation/http';
import { authorizationServerMetadata } from '@/lib/automation/oauth';

export const dynamic = 'force-dynamic';

export function GET() {
  return oauthJson(authorizationServerMetadata());
}
