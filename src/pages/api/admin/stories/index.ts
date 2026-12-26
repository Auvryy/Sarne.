import type { APIRoute } from 'astro';
import { getClientIp, recordAuditLog } from '../../../../lib/server/security';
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

export const GET: APIRoute = async ({ url }) => {
  const statusParam = url.searchParams.get('status') || 'all';
  const query = url.searchParams.get('q') || '';
  const status: StoryStatus | 'all' =
    statusParam === 'published' || statusParam === 'draft' ? statusParam : 'all';

  const stories = listStories({ status, query });
  return json({ stories });
};

export const POST: APIRoute = async ({ request, locals }) => {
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

  const created = createStory(parsed.data);
  recordAuditLog(
    'story.create',
    locals.session?.username || 'admin',
    getClientIp(request),
    `${created.status}: ${created.slug}`
  );

  return json({ story: created }, 201);
};
