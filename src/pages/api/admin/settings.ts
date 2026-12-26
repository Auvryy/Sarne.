import type { APIRoute } from 'astro';
import { getClientIp, recordAuditLog } from '../../../lib/server/security';
import { getSiteSettings, updateSiteSettings } from '../../../lib/server/settingsRepo';
import { settingsInputSchema } from '../../../lib/server/validation';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const GET: APIRoute = async () => {
  return json({ settings: getSiteSettings() });
};

export const PUT: APIRoute = async ({ request, locals }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON payload.' }, 400);
  }

  const parsed = settingsInputSchema.safeParse(body);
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
