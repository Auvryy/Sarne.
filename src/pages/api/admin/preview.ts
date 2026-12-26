import type { APIRoute } from 'astro';
import { renderSafeMarkdown } from '../../../lib/server/markdown';
import { computeReadTime } from '../../../lib/server/storiesRepo';

export const POST: APIRoute = async ({ request }) => {
  let body: { markdown?: string; location?: string };
  try {
    body = (await request.json()) as { markdown?: string; location?: string };
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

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
