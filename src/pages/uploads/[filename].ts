import type { APIRoute } from 'astro';
import fs from 'node:fs';
import { resolveSafeUploadPath } from '../../lib/server/uploads';

export const GET: APIRoute = async ({ params }) => {
  const raw = params.filename || '';
  // Guard against encoded path traversal or malformed filenames.
  if (raw.includes('/') || raw.includes('\\') || raw.includes('..')) {
    return new Response('Bad request', { status: 400 });
  }

  const resolved = resolveSafeUploadPath(raw);
  if (!resolved) {
    return new Response('Not found', { status: 404 });
  }

  const data = fs.readFileSync(resolved.path);
  return new Response(data, {
    status: 200,
    headers: {
      'Content-Type': resolved.mime,
      'Content-Length': String(data.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  });
};
