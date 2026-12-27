export type MediaKind = 'image' | 'gif' | 'video';

export interface UploadedMediaItem {
  id: string;
  filename: string;
  url: string;
  originalName: string;
  mimeType: string;
  kind: MediaKind;
  sizeBytes: number;
  createdAt: string;
}

export function isVideoUrl(url: string): boolean {
  const pathOnly = url.split(/[?#]/, 1)[0]?.toLowerCase() || '';
  return pathOnly.endsWith('.mp4') || pathOnly.endsWith('.webm');
}

export function isGifUrl(url: string): boolean {
  const pathOnly = url.split(/[?#]/, 1)[0]?.toLowerCase() || '';
  return pathOnly.endsWith('.gif');
}

export function sanitizeMarkdownAlt(raw: string): string {
  return raw
    .replace(/\.[^.]+$/, '')
    .replace(/[\[\]\r\n]+/g, ' ')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function safeJson<T extends Record<string, unknown> = Record<string, unknown>>(
  res: Response
): Promise<Partial<T> & { error?: string }> {
  try {
    const parsed = await res.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Partial<T> & { error?: string };
    }
    return {};
  } catch {
    return {};
  }
}

export function formatApiError(res: Response, fallback: string, data?: { error?: string }): string {
  if (res.status === 401) {
    return 'Your session expired. Sign in again in a new tab, then retry without losing your work.';
  }
  return data?.error || `${fallback} (${res.status})`;
}

export function getCsrfToken(): string {
  if (typeof document === 'undefined') return '';
  const meta = document.querySelector('meta[name="sarne-csrf"]');
  return meta?.getAttribute('content') || '';
}

export async function adminFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const method = (init.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    const token = getCsrfToken();
    if (token) headers.set('X-CSRF-Token', token);
  }
  return fetch(url, {
    ...init,
    headers,
    credentials: 'same-origin',
  });
}

export async function uploadMediaFile(
  file: File,
  options?: { imagesOnly?: boolean }
): Promise<UploadedMediaItem> {
  const form = new FormData();
  form.append('file', file, file.name || 'pasted-media');
  const endpoint = options?.imagesOnly ? '/api/admin/upload?kind=image' : '/api/admin/upload';
  const res = await adminFetch(endpoint, {
    method: 'POST',
    body: form,
  });
  const data = await safeJson<{ media: UploadedMediaItem }>(res);
  if (!res.ok || !data.media) {
    throw new Error(formatApiError(res, 'Upload failed', data));
  }
  return data.media;
}

export function uploadImageFile(file: File): Promise<UploadedMediaItem> {
  return uploadMediaFile(file, { imagesOnly: true });
}

export function extractClipboardImage(
  event: ClipboardEvent,
  options?: { allowVideo?: boolean }
): File | null {
  const allowVideo = options?.allowVideo ?? false;
  const items = event.clipboardData?.items;
  if (!items) return null;
  for (const item of items) {
    if (
      item.kind === 'file' &&
      (item.type.startsWith('image/') || (allowVideo && item.type.startsWith('video/')))
    ) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}
