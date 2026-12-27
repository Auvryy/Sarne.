import type { APIRoute } from 'astro';
import { getClientIp, recordAuditLog, requireAdminSession } from '../../../../lib/server/security';
import { deleteMedia } from '../../../../lib/server/uploads';

export const DELETE: APIRoute = async ({ params, request, locals }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;

  const id = params.id || '';
  const deleted = deleteMedia(id);
  if (!deleted) {
    return new Response(JSON.stringify({ error: 'Media item not found.' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  recordAuditLog(
    'media.delete',
    locals.session?.username || 'admin',
    getClientIp(request),
    `Deleted media id ${id}`
  );

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
