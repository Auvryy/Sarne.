import type { APIRoute } from 'astro';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { resolveSafeUploadPath } from '../../lib/server/uploads';

export const GET: APIRoute = async ({ params, request }) => {
  const raw = params.filename || '';
  // Guard against encoded path traversal or malformed filenames.
  if (raw.includes('/') || raw.includes('\\') || raw.includes('..')) {
    return new Response('Bad request', { status: 400 });
  }

  const resolved = resolveSafeUploadPath(raw);
  if (!resolved) {
    return new Response('Not found', { status: 404 });
  }

  const stat = fs.statSync(resolved.path);
  const totalSize = stat.size;
  const baseHeaders: Record<string, string> = {
    'Content-Type': resolved.mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  };

  const rangeHeader = request.headers.get('range');
  if (rangeHeader) {
    const match = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
    if (!match) {
      return new Response('Range not satisfiable', {
        status: 416,
        headers: { ...baseHeaders, 'Content-Range': `bytes */${totalSize}` },
      });
    }

    const start = match[1] ? Number.parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(Number.parseInt(match[2], 10), totalSize - 1) : totalSize - 1;

    if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start > end || start >= totalSize) {
      return new Response('Range not satisfiable', {
        status: 416,
        headers: { ...baseHeaders, 'Content-Range': `bytes */${totalSize}` },
      });
    }

    const chunkSize = end - start + 1;
    const nodeStream = fs.createReadStream(resolved.path, { start, end });
    const webStream = Readable.toWeb(nodeStream) as ReadableStream;

    return new Response(webStream, {
      status: 206,
      headers: {
        ...baseHeaders,
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Content-Length': String(chunkSize),
      },
    });
  }

  const nodeStream = fs.createReadStream(resolved.path);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;
  return new Response(webStream, {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(totalSize),
    },
  });
};
