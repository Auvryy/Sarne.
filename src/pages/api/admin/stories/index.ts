import type { APIRoute } from 'astro';
import {
  getClientIp,
  readJsonBody,
  recordAuditLog,
  requireAdminSession,
} from '../../../../lib/server/security';
import {
  createStory,
  listStories,
  type StoryStatus,
} from '../../../../lib/server/storiesRepo';
import { storyInputSchema } from '../../../../lib/server/validation';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const GET: APIRoute = async ({ url, locals, request }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;

  const statusParam = url.searchParams.get('status') || 'all';
  const query = (url.searchParams.get('q') || '').slice(0, 120);
  const status: StoryStatus | 'all' =
    statusParam === 'published' || statusParam === 'draft' ? statusParam : 'all';

  const stories = listStories({ status, query });
  return json({ stories });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;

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

  let created;
  try {
    created = createStory(parsed.data);
  } catch {
    return json({ error: 'Unable to save story right now.' }, 500);
  }

  recordAuditLog(
    'story.create',
    locals.session?.username || 'admin',
    getClientIp(request),
    `${created.status}: ${created.slug}`
  );

  return json({ story: created }, 201);
};
