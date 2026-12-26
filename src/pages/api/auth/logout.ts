import type { APIRoute } from 'astro';
import { buildClearCookieHeader, revokeSession } from '../../../lib/server/auth';
import {
  getClientIp,
  recordAuditLog,
  verifyCsrfToken,
  verifySameOrigin,
} from '../../../lib/server/security';

export const POST: APIRoute = async ({ request, locals }) => {
  const ip = getClientIp(request);

  if (!verifySameOrigin(request)) {
    return new Response(JSON.stringify({ error: 'Cross-origin request rejected.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (locals.session) {
    if (!verifyCsrfToken(request, locals.session.csrfToken)) {
      return new Response(JSON.stringify({ error: 'Invalid or missing CSRF token.' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    revokeSession(locals.session.id);
    recordAuditLog('logout', locals.session.username, ip, 'Session revoked');
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': buildClearCookieHeader(request),
    },
  });
};
