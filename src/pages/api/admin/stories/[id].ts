import type { APIRoute } from 'astro';
import { getClientIp, recordAuditLog } from '../../../../lib/server/security';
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

export const GET: APIRoute = async ({ params }) => {
  const id = params.id || '';
  const story = getStoryById(id);
  if (!story) return json({ error: 'Story not found.' }, 404);
  return json({ story });
};

export const PUT: APIRoute = async ({ params, request, locals }) => {
  const id = params.id || '';
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON payload.' }, 400);
  }

  const parsed = storyInputSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      {
        error: parsed.error.issues[0]?.message || 'Invalid story data.',
        issues: parsed.error.issues,
      },
      400
    );
  }

  const updated = updateStory(id, parsed.data);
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
  const id = params.id || '';
  const existing = getStoryById(id);
  if (!existing) return json({ error: 'Story not found.' }, 404);

  deleteStory(id);
  recordAuditLog(
    'story.delete',
    locals.session?.username || 'admin',
    getClientIp(request),
    `Deleted: ${existing.slug}`
  );

  return json({ ok: true });
};
