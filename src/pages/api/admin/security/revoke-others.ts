import type { APIRoute } from 'astro';
import { revokeOtherSessions } from '../../../../lib/server/auth';
import { getClientIp, recordAuditLog, requireAdminSession } from '../../../../lib/server/security';

export const POST: APIRoute = async ({ request, locals }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;
  const currentId = locals.session!.id;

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
