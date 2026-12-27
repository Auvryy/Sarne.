import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDb } from './db';
import { getUploadsDir } from './env';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB for images & GIFs
export const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB for MP4 & WebM videos

export type MediaKind = 'image' | 'gif' | 'video';

export interface DetectedMediaType {
  ext: 'jpg' | 'png' | 'gif' | 'webp' | 'avif' | 'mp4' | 'webm';
  mime: string;
  kind: MediaKind;
}

export interface MediaRecord {
  id: string;
  filename: string;
  url: string;
  originalName: string;
  mimeType: string;
  kind: MediaKind;
  sizeBytes: number;
  createdAt: string;
}

const SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(jpg|png|webp|gif|avif|mp4|webm)$/;

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

const MP4_BRANDS = new Set([
  'isom',
  'iso2',
  'iso3',
  'iso4',
  'iso5',
  'iso6',
  'mp41',
  'mp42',
  'avc1',
  'M4V ',
  'MSNV',
  'mp71',
  'f4v ',
  'dash',
]);

function readEbmlVint(buffer: Buffer, offset: number): { value: number; length: number } | null {
  if (offset >= buffer.length) return null;
  const first = buffer[offset];
  if (first === 0) return null;
  let mask = 0x80;
  let length = 1;
  while (length <= 8 && (first & mask) === 0) {
    mask >>= 1;
    length += 1;
  }
  if (length > 8 || offset + length > buffer.length) return null;
  let value = first & (mask - 1);
  for (let i = 1; i < length; i += 1) {
    value = value * 256 + buffer[offset + i];
  }
  return { value, length };
}

function isWebmEbmlHeader(buffer: Buffer): boolean {
  if (buffer.length < 16) return false;
  if (
    buffer[0] !== 0x1a ||
    buffer[1] !== 0x45 ||
    buffer[2] !== 0xdf ||
    buffer[3] !== 0xa3
  ) {
    return false;
  }
  const limit = Math.min(buffer.length, 256);
  // Look for EBML DocType element ID 0x42 0x82 inside the EBML header
  for (let i = 4; i < limit - 6; i += 1) {
    if (buffer[i] === 0x42 && buffer[i + 1] === 0x82) {
      const len = readEbmlVint(buffer, i + 2);
      if (!len) continue;
      const start = i + 2 + len.length;
      const end = start + len.value;
      if (len.value >= 4 && len.value <= 16 && end <= buffer.length) {
        const docType = buffer.subarray(start, end).toString('ascii').toLowerCase();
        if (docType === 'webm') return true;
      }
    }
  }
  return false;
}

export function getMediaKind(mimeType: string): MediaKind {
  if (mimeType === 'image/gif') return 'gif';
  if (mimeType.startsWith('video/')) return 'video';
  return 'image';
}

export function detectMediaType(buffer: Buffer): DetectedMediaType | null {
  if (buffer.length < 12) return null;

  // Reject SVG/HTML/XML masquerading as image or video
  const head = buffer
    .subarray(0, Math.min(buffer.length, 256))
    .toString('utf8')
    .trimStart()
    .toLowerCase();
  if (
    head.startsWith('<svg') ||
    head.startsWith('<?xml') ||
    head.startsWith('<!doctype') ||
    head.startsWith('<html') ||
    head.startsWith('<script')
  ) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg', kind: 'image' };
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
    return { ext: 'png', mime: 'image/png', kind: 'image' };
  }

  // GIF: GIF87a or GIF89a
  const gifSig = buffer.subarray(0, 6).toString('ascii');
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return { ext: 'gif', mime: 'image/gif', kind: 'gif' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp', kind: 'image' };
  }

  // ISO BMFF (AVIF image vs MP4 video)
  if (buffer.length >= 16 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const boxSize = buffer.readUInt32BE(0);
    if (boxSize >= 16 && boxSize <= buffer.length) {
      const majorBrand = buffer.subarray(8, 12).toString('ascii');
      const brands = new Set<string>([majorBrand]);
      for (let off = 16; off + 4 <= boxSize && off < 128; off += 4) {
        brands.add(buffer.subarray(off, off + 4).toString('ascii'));
      }
      if (brands.has('avif') || brands.has('avis')) {
        return { ext: 'avif', mime: 'image/avif', kind: 'image' };
      }
      // Explicitly reject QuickTime MOV labeled purely as 'qt  '
      if (majorBrand !== 'qt  ') {
        for (const b of brands) {
          if (MP4_BRANDS.has(b)) {
            return { ext: 'mp4', mime: 'video/mp4', kind: 'video' };
          }
        }
      }
    }
  }

  // WebM: EBML magic header + DocType element (0x42 0x82) == "webm"
  if (isWebmEbmlHeader(buffer)) {
    return { ext: 'webm', mime: 'video/webm', kind: 'video' };
  }

  return null;
}

// Backwards-compatible alias
export const detectImageType = detectMediaType;

export function saveUploadedMedia(
  buffer: Buffer,
  originalName: string,
  options?: { imagesOnly?: boolean }
): MediaRecord {
  const detected = detectMediaType(buffer);
  if (!detected) {
    const err = new Error(
      'Unsupported file type. Upload JPEG, PNG, GIF, WebP, AVIF images (max 10 MB) or MP4/WebM videos (max 50 MB).'
    );
    (err as Error & { status?: number }).status = 415;
    throw err;
  }

  if (options?.imagesOnly && detected.kind === 'video') {
    const err = new Error('Please upload an image (JPEG, PNG, GIF, WebP, or AVIF), not a video.');
    (err as Error & { status?: number }).status = 415;
    throw err;
  }

  const maxBytes = detected.kind === 'video' ? MAX_VIDEO_UPLOAD_BYTES : MAX_UPLOAD_BYTES;
  if (buffer.length > maxBytes) {
    const limitLabel = detected.kind === 'video' ? '50 MB' : '10 MB';
    const err = new Error(`File exceeds the ${limitLabel} upload limit.`);
    (err as Error & { status?: number }).status = 413;
    throw err;
  }

  const uploadsDir = getUploadsDir();
  fs.mkdirSync(uploadsDir, { recursive: true });

  const id = crypto.randomUUID();
  const filename = `${Date.now()}-${id}.${detected.ext}`;
  const resolvedUploadsDir = path.resolve(uploadsDir);
  const targetPath = path.resolve(resolvedUploadsDir, filename);

  // Strict path containment check
  if (!targetPath.startsWith(resolvedUploadsDir + path.sep)) {
    throw new Error('Invalid upload target path.');
  }

  fs.writeFileSync(targetPath, buffer, { mode: 0o644 });

  const stripped = (originalName || `media.${detected.ext}`)
    .split(/[/\\]/)
    .pop()
    ?.replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  const safeOriginal = (stripped || `media.${detected.ext}`).slice(0, 120);
  const createdAt = new Date().toISOString();

  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO media (id, filename, original_name, mime_type, size_bytes, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, filename, safeOriginal, detected.mime, buffer.length, createdAt);
  } catch (err) {
    try {
      fs.unlinkSync(targetPath);
    } catch {
      // Ignore cleanup error
    }
    throw err;
  }

  return {
    id,
    filename,
    url: `/uploads/${filename}`,
    originalName: safeOriginal,
    mimeType: detected.mime,
    kind: detected.kind,
    sizeBytes: buffer.length,
    createdAt,
  };
}

// Backwards-compatible alias
export const saveUploadedImage = saveUploadedMedia;

export function resolveSafeUploadPath(filename: string): { path: string; mime: string } | null {
  if (!SAFE_FILENAME_RE.test(filename)) return null;
  let uploadsRealDir: string;
  let fullRealPath: string;
  try {
    uploadsRealDir = fs.realpathSync(getUploadsDir());
    const candidate = path.resolve(uploadsRealDir, filename);
    if (!candidate.startsWith(uploadsRealDir + path.sep)) return null;
    fullRealPath = fs.realpathSync(candidate);
    if (!fullRealPath.startsWith(uploadsRealDir + path.sep)) return null;
    const stat = fs.statSync(fullRealPath);
    if (!stat.isFile()) return null;
  } catch {
    return null;
  }

  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const mime = EXT_TO_MIME[ext];
  if (!mime) return null;

  return { path: fullRealPath, mime };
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
    kind: getMediaKind(r.mime_type),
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

  const deleted = db.prepare('DELETE FROM media WHERE id = ?').run(id);
  if (Number(deleted.changes) === 0) return false;

  const safe = resolveSafeUploadPath(row.filename);
  if (safe) {
    try {
      fs.unlinkSync(safe.path);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        // File already missing or unremovable; DB row is already deleted cleanly.
      }
    }
  }

  return true;
}
