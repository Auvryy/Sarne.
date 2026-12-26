import type { APIRoute } from 'astro';
import { listActiveSessions } from '../../../lib/server/auth';
import { listAuditLogs } from '../../../lib/server/security';

export const GET: APIRoute = async ({ locals }) => {
  const currentId = locals.session?.id || '';
  const sessions = listActiveSessions().map((s) => ({
    ...s,
    id: s.id.slice(0, 12),
    current: s.id === currentId,
  }));
  const auditLogs = listAuditLogs(60);

  return new Response(JSON.stringify({ sessions, auditLogs }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
