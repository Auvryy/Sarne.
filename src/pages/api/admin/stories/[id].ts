import type { APIRoute } from 'astro';
import {
  getClientIp,
  readJsonBody,
  recordAuditLog,
  requireAdminSession,
} from '../../../../lib/server/security';
import {
  deleteStory,
  getStoryById,
  updateStory,
} from '../../../../lib/server/storiesRepo';
import { storyInputSchema } from '../../../../lib/server/validation';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const GET: APIRoute = async ({ params, locals, request }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;

  const id = params.id || '';
  const story = getStoryById(id);
  if (!story) return json({ error: 'Story not found.' }, 404);
  return json({ story });
};

export const PUT: APIRoute = async ({ params, request, locals }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;

  const id = params.id || '';
  const rawBody = await readJsonBody(request, 262_144);
  if (!rawBody.ok) {
    return json({ error: rawBody.error }, rawBody.status);
  }

  const parsed = storyInputSchema.safeParse(rawBody.data);
  if (!parsed.success) {
    return json(
      {
        error: parsed.error.issues[0]?.message || 'Invalid story data.',
        issues: parsed.error.issues,
      },
      400
    );
  }

  let updated;
  try {
    updated = updateStory(id, parsed.data);
  } catch {
    return json({ error: 'Unable to update story right now.' }, 500);
  }
  if (!updated) return json({ error: 'Story not found.' }, 404);

  recordAuditLog(
    'story.update',
    locals.session?.username || 'admin',
    getClientIp(request),
    `${updated.status}: ${updated.slug}`
  );

  return json({ story: updated });
};

export const DELETE: APIRoute = async ({ params, request, locals }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;

  const id = params.id || '';
  const existing = getStoryById(id);
  if (!existing) return json({ error: 'Story not found.' }, 404);

  const removed = deleteStory(id);
  if (!removed) return json({ error: 'Story not found.' }, 404);

  recordAuditLog(
    'story.delete',
    locals.session?.username || 'admin',
    getClientIp(request),
    `Deleted: ${existing.slug}`
  );

  return json({ ok: true });
};
