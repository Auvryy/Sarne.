import type { APIRoute } from 'astro';
import { resolvePublicOrigin } from '../lib/server/security';

export const GET: APIRoute = ({ request, url }) => {
  const origin = resolvePublicOrigin(request, url.origin);
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
