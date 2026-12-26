import type { APIRoute } from 'astro';
import { listMedia } from '../../../../lib/server/uploads';

export const GET: APIRoute = async () => {
  return new Response(JSON.stringify({ media: listMedia() }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
