import type { APIRoute } from 'astro';
import {
  getClientIp,
  recordAuditLog,
  requireAdminSession,
} from '../../../lib/server/security';
import { MAX_VIDEO_UPLOAD_BYTES, saveUploadedMedia } from '../../../lib/server/uploads';

const MAX_REQUEST_BYTES = MAX_VIDEO_UPLOAD_BYTES + 1024 * 512;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function readBoundedBody(
  request: Request,
  maxBytes: number
): Promise<{ ok: true; buffer: Uint8Array } | { ok: false; status: number; error: string }> {
  const rawLength = request.headers.get('content-length');
  if (rawLength !== null) {
    const trimmed = rawLength.trim();
    if (!/^\d+$/.test(trimmed)) {
      return { ok: false, status: 400, error: 'Invalid Content-Length header.' };
    }
    const contentLength = Number(trimmed);
    if (!Number.isSafeInteger(contentLength) || contentLength < 0) {
      return { ok: false, status: 400, error: 'Invalid Content-Length header.' };
    }
    if (contentLength > maxBytes) {
      return { ok: false, status: 413, error: 'File exceeds the 50 MB upload limit.' };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, error: 'Missing request body.' };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413, error: 'File exceeds the 50 MB upload limit.' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: 'Failed to read upload stream.' };
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, buffer: merged };
}

export const POST: APIRoute = async ({ request, locals, url }) => {
  const denied = requireAdminSession(locals, request);
  if (denied) return denied;

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    return json({ error: 'Expected multipart/form-data upload.' }, 400);
  }

  const bodyResult = await readBoundedBody(request, MAX_REQUEST_BYTES);
  if (!bodyResult.ok) {
    return json({ error: bodyResult.error }, bodyResult.status);
  }

  let formData: FormData;
  try {
    const parseReq = new Request('http://local.invalid/upload', {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body: bodyResult.buffer as BodyInit,
    });
    formData = await parseReq.formData();
  } catch {
    return json({ error: 'Expected valid multipart/form-data upload.' }, 400);
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return json({ error: 'Missing media file.' }, 400);
  }

  if (file.size === 0) {
    return json({ error: 'Uploaded file is empty.' }, 400);
  }

  if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
    return json({ error: 'File exceeds the 50 MB upload limit.' }, 413);
  }

  const imagesOnly = url.searchParams.get('kind') === 'image';
  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const media = saveUploadedMedia(buffer, file.name, { imagesOnly });
    recordAuditLog(
      'media.upload',
      locals.session?.username || 'admin',
      getClientIp(request),
      `${media.filename} (${media.mimeType}, ${media.sizeBytes} bytes)`
    );
    return json({ media }, 201);
  } catch (err) {
    const taggedStatus = (err as Error & { status?: number }).status;
    if (typeof taggedStatus === 'number' && taggedStatus >= 400 && taggedStatus < 500) {
      return json({ error: (err as Error).message }, taggedStatus);
    }
    return json({ error: 'Upload failed.' }, 500);
  }
};
