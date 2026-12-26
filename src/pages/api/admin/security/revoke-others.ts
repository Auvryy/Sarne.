import type { APIRoute } from 'astro';
import { revokeOtherSessions } from '../../../../lib/server/auth';
import { getClientIp, recordAuditLog } from '../../../../lib/server/security';

export const POST: APIRoute = async ({ request, locals }) => {
  const currentId = locals.session?.id;
  if (!currentId) {
    return new Response(JSON.stringify({ error: 'Authentication required.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const revokedCount = revokeOtherSessions(currentId);
  recordAuditLog(
    'session.revoke_others',
    locals.session?.username || 'admin',
    getClientIp(request),
    `Revoked ${revokedCount} other session(s)`
  );

  return new Response(JSON.stringify({ ok: true, revokedCount }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
