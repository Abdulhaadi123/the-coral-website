// Served at /.well-known/oauth-protected-resource (see the rewrites in next.config.js).
import { oauthJson } from '@/lib/automation/http';
import { protectedResourceMetadata } from '@/lib/automation/oauth';

export const dynamic = 'force-dynamic';

export function GET() {
  return oauthJson(protectedResourceMetadata());
}
