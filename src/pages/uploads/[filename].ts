import type { APIRoute } from 'astro';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { resolveSafeUploadPath } from '../../lib/server/uploads';

type RangeResult =
  | { kind: 'full' }
  | { kind: 'partial'; start: number; end: number }
  | { kind: 'invalid' };

function parseByteRange(rangeHeader: string | null, totalSize: number): RangeResult {
  if (!rangeHeader) return { kind: 'full' };
  const trimmed = rangeHeader.trim();
  if (!trimmed.toLowerCase().startsWith('bytes=')) return { kind: 'invalid' };

  const spec = trimmed.slice(6).trim();
  // RFC 9110 §14.2: ignore multi-range requests and serve full 200 OK
  if (spec.includes(',')) return { kind: 'full' };

  const match = spec.match(/^(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2])) {
    return { kind: 'invalid' };
  }

  if (!match[1] && match[2]) {
    // Suffix range: bytes=-N (last N bytes)
    const suffixLen = Number.parseInt(match[2], 10);
    if (!Number.isSafeInteger(suffixLen) || suffixLen <= 0 || totalSize === 0) {
      return { kind: 'invalid' };
    }
    const start = Math.max(0, totalSize - suffixLen);
    return { kind: 'partial', start, end: totalSize - 1 };
  }

  // Bounded or open-ended range: bytes=start-end?
  const start = Number.parseInt(match[1], 10);
  const end = match[2]
    ? Math.min(Number.parseInt(match[2], 10), totalSize - 1)
    : totalSize - 1;

  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    start >= totalSize ||
    start > end
  ) {
    return { kind: 'invalid' };
  }

  return { kind: 'partial', start, end };
}

function matchesIfNoneMatch(header: string | null, etag: string): boolean {
  if (!header) return false;
  const trimmed = header.trim();
  if (trimmed === '*') return true;
  return trimmed
    .split(',')
    .map((part) => part.trim().replace(/^W\//, ''))
    .includes(etag);
}

function resolveMediaResponseMeta(rawFilename: string, request: Request) {
  if (!rawFilename || rawFilename.includes('/') || rawFilename.includes('\\') || rawFilename.includes('..')) {
    return { error: new Response('Bad request', { status: 400 }) } as const;
  }

  const resolved = resolveSafeUploadPath(rawFilename);
  if (!resolved) {
    return { error: new Response('Not found', { status: 404 }) } as const;
  }

  let stat: fs.Stats;
  try {
    stat = fs.statSync(resolved.path);
  } catch {
    return { error: new Response('Not found', { status: 404 }) } as const;
  }

  if (!stat.isFile()) {
    return { error: new Response('Not found', { status: 404 }) } as const;
  }

  const totalSize = stat.size;
  const etag = `"${totalSize.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const lastModified = stat.mtime.toUTCString();
  const baseHeaders: Record<string, string> = {
    'Content-Type': resolved.mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    ETag: etag,
    'Last-Modified': lastModified,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
  };

  if (matchesIfNoneMatch(request.headers.get('if-none-match'), etag)) {
    return {
      status: 304,
      headers: baseHeaders,
      stream: false as const,
      path: resolved.path,
    };
  }

  let rangeHeader = request.headers.get('range');
  const ifRange = request.headers.get('if-range');
  if (rangeHeader && ifRange) {
    const trimmed = ifRange.trim();
    const matchesTag = trimmed.replace(/^W\//, '') === etag;
    const matchesDate = Date.parse(trimmed) >= Math.floor(stat.mtimeMs / 1000) * 1000;
    if (!matchesTag && !matchesDate) {
      rangeHeader = null;
    }
  }

  const range = parseByteRange(rangeHeader, totalSize);
  if (range.kind === 'invalid') {
    return {
      status: 416,
      headers: { ...baseHeaders, 'Content-Range': `bytes */${totalSize}` },
      stream: false as const,
      path: resolved.path,
    };
  }

  if (range.kind === 'partial') {
    const chunkSize = range.end - range.start + 1;
    return {
      status: 206,
      headers: {
        ...baseHeaders,
        'Content-Range': `bytes ${range.start}-${range.end}/${totalSize}`,
        'Content-Length': String(chunkSize),
      },
      stream: true as const,
      start: range.start,
      end: range.end,
      path: resolved.path,
    };
  }

  return {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(totalSize),
    },
    stream: true as const,
    start: undefined,
    end: undefined,
    path: resolved.path,
  };
}

export const HEAD: APIRoute = async ({ params, request }) => {
  const meta = resolveMediaResponseMeta(params.filename || '', request);
  if ('error' in meta) return meta.error as Response;
  return new Response(null, { status: meta.status, headers: meta.headers });
};

export const GET: APIRoute = async ({ params, request }) => {
  const meta = resolveMediaResponseMeta(params.filename || '', request);
  if ('error' in meta) return meta.error as Response;
  if (!meta.stream) {
    return new Response(meta.status === 416 ? 'Range not satisfiable' : null, {
      status: meta.status,
      headers: meta.headers,
    });
  }

  const nodeStream =
    meta.start !== undefined && meta.end !== undefined
      ? fs.createReadStream(meta.path, { start: meta.start, end: meta.end })
      : fs.createReadStream(meta.path);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;
  return new Response(webStream, {
    status: meta.status,
    headers: meta.headers,
  });
};
