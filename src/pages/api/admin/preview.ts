import type { APIRoute } from 'astro';
import { renderSafeMarkdown } from '../../../lib/server/markdown';
import { readJsonBody, requireAdminSession } from '../../../lib/server/security';
import { computeReadTime } from '../../../lib/server/storiesRepo';

export const POST: APIRoute = async ({ request, locals }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;

  const rawBody = await readJsonBody(request, 262_144);
  if (!rawBody.ok) {
    return new Response(JSON.stringify({ error: rawBody.error }), {
      status: rawBody.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = rawBody.data;
  const markdown = typeof body.markdown === 'string' ? body.markdown.slice(0, 120_000) : '';
  const location = typeof body.location === 'string' ? body.location.slice(0, 80) : undefined;
  const html = renderSafeMarkdown(markdown, location);

  return new Response(
    JSON.stringify({
      html,
      readTime: computeReadTime(markdown),
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  );
};
