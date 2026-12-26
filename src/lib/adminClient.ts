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
  return /\.(mp4|webm)(\?.*)?$/i.test(url);
}

export function isGifUrl(url: string): boolean {
  return /\.gif(\?.*)?$/i.test(url);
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

export async function uploadMediaFile(file: File): Promise<UploadedMediaItem> {
  const form = new FormData();
  form.append('file', file, file.name || 'pasted-media');
  const res = await adminFetch('/api/admin/upload', {
    method: 'POST',
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Upload failed (${res.status})`);
  }
  return data.media as UploadedMediaItem;
}

// Backwards-compatible alias
export const uploadImageFile = uploadMediaFile;

export function extractClipboardImage(event: ClipboardEvent): File | null {
  const items = event.clipboardData?.items;
  if (!items) return null;
  for (const item of items) {
    if (item.kind === 'file' && (item.type.startsWith('image/') || item.type.startsWith('video/'))) {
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
