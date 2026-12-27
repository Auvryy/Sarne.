import type { APIRoute } from 'astro';
import { requireAdminSession } from '../../../../lib/server/security';
import { listMedia } from '../../../../lib/server/uploads';

export const GET: APIRoute = async ({ locals, request }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;

  return new Response(JSON.stringify({ media: listMedia() }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
