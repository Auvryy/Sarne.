import type { APIRoute } from 'astro';
import { getClientIp, recordAuditLog } from '../../../lib/server/security';
import { MAX_VIDEO_UPLOAD_BYTES, saveUploadedMedia } from '../../../lib/server/uploads';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const POST: APIRoute = async ({ request, locals }) => {
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_VIDEO_UPLOAD_BYTES + 1024 * 512) {
    return json({ error: 'File exceeds the 50 MB upload limit.' }, 413);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return json({ error: 'Expected multipart/form-data upload.' }, 400);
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

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const media = saveUploadedMedia(buffer, file.name);
    recordAuditLog(
      'media.upload',
      locals.session?.username || 'admin',
      getClientIp(request),
      `${media.filename} (${media.mimeType}, ${media.sizeBytes} bytes)`
    );
    return json({ media }, 201);
  } catch (err) {
    const status = (err as Error & { status?: number }).status || 400;
    const message = err instanceof Error ? err.message : 'Upload failed.';
    return json({ error: message }, status);
  }
};
