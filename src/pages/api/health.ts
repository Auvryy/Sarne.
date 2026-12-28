import type { APIRoute } from 'astro';
import { getDb } from '../../lib/server/db';

export const GET: APIRoute = () => {
  try {
    getDb().prepare('SELECT 1 AS ok').get();
    return new Response(JSON.stringify({ status: 'ok' }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response(JSON.stringify({ status: 'error' }), {
      status: 503,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  }
};
