import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDb } from './db';
import { getUploadsDir } from './env';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export interface DetectedImageType {
  ext: 'jpg' | 'png' | 'gif' | 'webp' | 'avif';
  mime: string;
}

export interface MediaRecord {
  id: string;
  filename: string;
  url: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

const SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(jpg|png|webp|gif|avif)$/;

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
};

export function detectImageType(buffer: Buffer): DetectedImageType | null {
  if (buffer.length < 12) return null;

  // Reject SVG/HTML/XML masquerading as image
  const head = buffer.subarray(0, Math.min(buffer.length, 256)).toString('utf8').trimStart().toLowerCase();
  if (head.startsWith('<svg') || head.startsWith('<?xml') || head.startsWith('<!doctype') || head.startsWith('<html')) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // GIF: GIF87a or GIF89a
  const gifSig = buffer.subarray(0, 6).toString('ascii');
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return { ext: 'gif', mime: 'image/gif' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  // AVIF: ....ftypavif / ftypavis
  const ftyp = buffer.subarray(4, 12).toString('ascii');
  if (ftyp === 'ftypavif' || ftyp === 'ftypavis') {
    return { ext: 'avif', mime: 'image/avif' };
  }

  return null;
}

export function saveUploadedImage(buffer: Buffer, originalName: string): MediaRecord {
  const detected = detectImageType(buffer);
  if (!detected) {
    const err = new Error('Unsupported file type. Upload JPEG, PNG, WebP, GIF, or AVIF images only.');
    (err as Error & { status?: number }).status = 415;
    throw err;
  }

  if (buffer.length > MAX_UPLOAD_BYTES) {
    const err = new Error('File exceeds the 10 MB upload limit.');
    (err as Error & { status?: number }).status = 413;
    throw err;
  }

  const uploadsDir = getUploadsDir();
  fs.mkdirSync(uploadsDir, { recursive: true });

  const id = crypto.randomUUID();
  const filename = `${Date.now()}-${id}.${detected.ext}`;
  const targetPath = path.resolve(uploadsDir, filename);

  // Strict path containment check
  if (!targetPath.startsWith(path.resolve(uploadsDir) + path.sep)) {
    throw new Error('Invalid upload target path.');
  }

  fs.writeFileSync(targetPath, buffer, { mode: 0o644 });

  const safeOriginal = path.basename(originalName || `image.${detected.ext}`).slice(0, 120);
  const createdAt = new Date().toISOString();

  const db = getDb();
  db.prepare(
    `INSERT INTO media (id, filename, original_name, mime_type, size_bytes, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, filename, safeOriginal, detected.mime, buffer.length, createdAt);

  return {
    id,
    filename,
    url: `/uploads/${filename}`,
    originalName: safeOriginal,
    mimeType: detected.mime,
    sizeBytes: buffer.length,
    createdAt,
  };
}

export function resolveSafeUploadPath(filename: string): { path: string; mime: string } | null {
  if (!SAFE_FILENAME_RE.test(filename)) return null;
  const uploadsDir = path.resolve(getUploadsDir());
  const fullPath = path.resolve(uploadsDir, filename);
  if (!fullPath.startsWith(uploadsDir + path.sep)) return null;
  if (!fs.existsSync(fullPath)) return null;

  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const mime = EXT_TO_MIME[ext];
  if (!mime) return null;

  return { path: fullPath, mime };
}

export function listMedia(): MediaRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT id, filename, original_name, mime_type, size_bytes, created_at FROM media ORDER BY created_at DESC'
    )
    .all() as Array<{
    id: string;
    filename: string;
    original_name: string;
    mime_type: string;
    size_bytes: number;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    filename: r.filename,
    url: `/uploads/${r.filename}`,
    originalName: r.original_name,
    mimeType: r.mime_type,
    sizeBytes: r.size_bytes,
    createdAt: r.created_at,
  }));
}

export function deleteMedia(id: string): boolean {
  const db = getDb();
  const row = db.prepare('SELECT id, filename FROM media WHERE id = ?').get(id) as
    | { id: string; filename: string }
    | undefined;
  if (!row) return false;

  const safe = resolveSafeUploadPath(row.filename);
  if (safe && fs.existsSync(safe.path)) {
    fs.unlinkSync(safe.path);
  }

  db.prepare('DELETE FROM media WHERE id = ?').run(id);
  return true;
}
