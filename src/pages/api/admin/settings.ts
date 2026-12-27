import type { APIRoute } from 'astro';
import {
  getClientIp,
  readJsonBody,
  recordAuditLog,
  requireAdminSession,
} from '../../../lib/server/security';
import { getSiteSettings, updateSiteSettings } from '../../../lib/server/settingsRepo';
import { settingsInputSchema } from '../../../lib/server/validation';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const GET: APIRoute = async ({ locals, request }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;

  return json({ settings: getSiteSettings() });
};

export const PUT: APIRoute = async ({ request, locals }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;

  const rawBody = await readJsonBody(request, 65_536);
  if (!rawBody.ok) {
    return json({ error: rawBody.error }, rawBody.status);
  }

  const parsed = settingsInputSchema.safeParse(rawBody.data);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues[0]?.message || 'Invalid settings payload.' },
      400
    );
  }

  const settings = updateSiteSettings(parsed.data);
  recordAuditLog(
    'settings.update',
    locals.session?.username || 'admin',
    getClientIp(request),
    'Updated site and author profile'
  );

  return json({ settings });
};
