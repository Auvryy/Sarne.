import crypto from 'node:crypto';
import type { Topic } from '../../config/site';
import type { StampPalette, StorySummary } from '../stories';
import { getDb } from './db';

export type StoryStatus = 'draft' | 'published';

export interface StoryRecord extends StorySummary {
  id: string;
  status: StoryStatus;
  bodyMarkdown: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoryInput {
  slug?: string;
  title: string;
  titleItalic?: string | null;
  topic: Topic;
  status: StoryStatus;
  publishedAt: string;
  readTime?: string;
  excerpt: string;
  bodyMarkdown: string;
  coverImage: string;
  coverAlt: string;
  featured: boolean;
  featuredOrder?: number | null;
  postcard: {
    location: string;
    stampLabel: string;
    stampPalette: StampPalette;
    greeting: string;
    note: string;
    signature: string;
  };
}

interface StoryRow {
  id: string;
  slug: string;
  title: string;
  title_italic: string | null;
  topic: Topic;
  status: StoryStatus;
  published_at: string;
  read_time: string;
  excerpt: string;
  body_markdown: string;
  cover_image: string;
  cover_alt: string;
  featured: number;
  featured_order: number | null;
  postcard_location: string;
  postcard_stamp_label: string;
  postcard_stamp_palette: StampPalette;
  postcard_greeting: string;
  postcard_note: string;
  postcard_signature: string;
  created_at: string;
  updated_at: string;
}

export function normalizePublishedAt(input: string, fallback?: string): string {
  const trimmed = (input || '').trim();
  const fullMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})/);
  if (fullMatch) return `${fullMatch[1]}T${fullMatch[2]}`;
  const dateOnlyMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (dateOnlyMatch) return `${dateOnlyMatch[1]}T09:00`;
  if (fallback) return normalizePublishedAt(fallback);
  return new Date().toISOString().slice(0, 16);
}

export function formatIsoDate(dateStr: string): string {
  const normalized = normalizePublishedAt(dateStr);
  const [datePart, timePart] = normalized.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = (timePart || '09:00').split(':').map(Number);
  const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0));
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatIsoDateTime(dateStr: string): string {
  const normalized = normalizePublishedAt(dateStr);
  const [datePart, timePart] = normalized.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = (timePart || '09:00').split(':').map(Number);
  const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0));
  if (Number.isNaN(date.getTime())) return dateStr;
  const day = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(date);
  return `${day} · ${time}`;
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || `story-${Date.now()}`
  );
}

export function computeReadTime(markdown: string): string {
  const words = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[postcard\]/gi, ' ')
    .replace(/[#>*_`[\]()!-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 200));
  return `${mins} min read`;
}

function rowToRecord(row: StoryRow): StoryRecord {
  const titleItalic = row.title_italic || undefined;
  const publishedAt = normalizePublishedAt(row.published_at);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    titleItalic,
    fullTitle: titleItalic ? `${row.title} ${titleItalic}` : row.title,
    topic: row.topic,
    status: row.status,
    publishedAt,
    formattedDate: formatIsoDate(publishedAt),
    formattedDateTime: formatIsoDateTime(publishedAt),
    readTime: row.read_time,
    excerpt: row.excerpt,
    bodyMarkdown: row.body_markdown,
    coverImage: row.cover_image,
    coverAlt: row.cover_alt,
    featured: Boolean(row.featured),
    featuredOrder: row.featured_order ?? undefined,
    postcard: {
      location: row.postcard_location,
      stampLabel: row.postcard_stamp_label,
      stampPalette: row.postcard_stamp_palette,
      greeting: row.postcard_greeting,
      note: row.postcard_note,
      signature: row.postcard_signature,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicSummary(record: StoryRecord): StorySummary {
  return {
    slug: record.slug,
    title: record.title,
    titleItalic: record.titleItalic,
    fullTitle: record.fullTitle,
    topic: record.topic,
    publishedAt: record.publishedAt,
    formattedDate: record.formattedDate,
    formattedDateTime: record.formattedDateTime,
    readTime: record.readTime,
    excerpt: record.excerpt,
    coverImage: record.coverImage,
    coverAlt: record.coverAlt,
    featured: record.featured,
    featuredOrder: record.featuredOrder,
    postcard: record.postcard,
  };
}

function ensureUniqueSlug(desired: string, excludeId?: string): string {
  const db = getDb();
  const base = slugify(desired);
  let candidate = base;
  let counter = 2;

  while (true) {
    const existing = excludeId
      ? (db.prepare('SELECT id FROM stories WHERE slug = ? AND id != ?').get(candidate, excludeId) as
          | { id: string }
          | undefined)
      : (db.prepare('SELECT id FROM stories WHERE slug = ?').get(candidate) as
          | { id: string }
          | undefined);

    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

interface StorySummaryRow {
  slug: string;
  title: string;
  title_italic: string | null;
  topic: Topic;
  published_at: string;
  read_time: string;
  excerpt: string;
  cover_image: string;
  cover_alt: string;
  featured: number;
  featured_order: number | null;
  postcard_location: string;
  postcard_stamp_label: string;
  postcard_stamp_palette: StampPalette;
  postcard_greeting: string;
  postcard_note: string;
  postcard_signature: string;
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function summaryRowToPublic(row: StorySummaryRow): StorySummary {
  const titleItalic = row.title_italic || undefined;
  const publishedAt = normalizePublishedAt(row.published_at);
  return {
    slug: row.slug,
    title: row.title,
    titleItalic,
    fullTitle: titleItalic ? `${row.title} ${titleItalic}` : row.title,
    topic: row.topic,
    publishedAt,
    formattedDate: formatIsoDate(publishedAt),
    formattedDateTime: formatIsoDateTime(publishedAt),
    readTime: row.read_time,
    excerpt: row.excerpt,
    coverImage: row.cover_image,
    coverAlt: row.cover_alt,
    featured: Boolean(row.featured),
    featuredOrder: row.featured_order ?? undefined,
    postcard: {
      location: row.postcard_location,
      stampLabel: row.postcard_stamp_label,
      stampPalette: row.postcard_stamp_palette,
      greeting: row.postcard_greeting,
      note: row.postcard_note,
      signature: row.postcard_signature,
    },
  };
}

const SUMMARY_COLUMNS = `
  slug, title, title_italic, topic, published_at, read_time,
  excerpt, cover_image, cover_alt, featured, featured_order,
  postcard_location, postcard_stamp_label, postcard_stamp_palette,
  postcard_greeting, postcard_note, postcard_signature
`;

export function listStories(options?: {
  status?: StoryStatus | 'all';
  topic?: Topic;
  query?: string;
}): StoryRecord[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: Array<string> = [];

  if (options?.status && options.status !== 'all') {
    clauses.push('status = ?');
    params.push(options.status);
  }

  if (options?.topic) {
    clauses.push('topic = ?');
    params.push(options.topic);
  }

  if (options?.query && options.query.trim()) {
    const q = `%${escapeLike(options.query.trim().slice(0, 120).toLowerCase())}%`;
    clauses.push(
      `(LOWER(title) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(title_italic, '')) LIKE ? ESCAPE '\\' OR LOWER(excerpt) LIKE ? ESCAPE '\\' OR LOWER(postcard_location) LIKE ? ESCAPE '\\' OR LOWER(topic) LIKE ? ESCAPE '\\')`
    );
    params.push(q, q, q, q, q);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM stories ${where} ORDER BY published_at DESC, updated_at DESC`)
    .all(...params) as unknown as StoryRow[];

  return rows.map(rowToRecord);
}

export function listPublishedSummaries(): StorySummary[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ${SUMMARY_COLUMNS} FROM stories WHERE status = 'published' ORDER BY published_at DESC, updated_at DESC`
    )
    .all() as unknown as StorySummaryRow[];
  return rows.map(summaryRowToPublic);
}

export function listFeaturedSummaries(): StorySummary[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ${SUMMARY_COLUMNS} FROM stories WHERE status = 'published' AND featured = 1 ORDER BY COALESCE(featured_order, 99) ASC, published_at DESC`
    )
    .all() as unknown as StorySummaryRow[];
  return rows.map(summaryRowToPublic);
}

export function getStoryById(id: string): StoryRecord | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM stories WHERE id = ?').get(id) as unknown as
    | StoryRow
    | undefined;
  return row ? rowToRecord(row) : null;
}

export function getStoryBySlug(slug: string, options?: { includeDrafts?: boolean }): StoryRecord | null {
  const db = getDb();
  const row = options?.includeDrafts
    ? (db.prepare('SELECT * FROM stories WHERE slug = ?').get(slug) as unknown as StoryRow | undefined)
    : (db.prepare("SELECT * FROM stories WHERE slug = ? AND status = 'published'").get(slug) as unknown as
        | StoryRow
        | undefined);
  return row ? rowToRecord(row) : null;
}

export function createStory(input: StoryInput): StoryRecord {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const readTime = input.readTime?.trim() || computeReadTime(input.bodyMarkdown);
  const publishedAt = normalizePublishedAt(input.publishedAt, now);

  db.exec('BEGIN IMMEDIATE');
  try {
    const slug = ensureUniqueSlug(input.slug || input.title);
    db.prepare(`
      INSERT INTO stories (
        id, slug, title, title_italic, topic, status, published_at, read_time,
        excerpt, body_markdown, cover_image, cover_alt, featured, featured_order,
        postcard_location, postcard_stamp_label, postcard_stamp_palette,
        postcard_greeting, postcard_note, postcard_signature, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      slug,
      input.title.trim(),
      input.titleItalic?.trim() || null,
      input.topic,
      input.status,
      publishedAt,
      readTime,
      input.excerpt.trim(),
      input.bodyMarkdown,
      input.coverImage.trim(),
      input.coverAlt.trim(),
      input.featured ? 1 : 0,
      input.featured && input.featuredOrder ? input.featuredOrder : null,
      input.postcard.location.trim(),
      input.postcard.stampLabel.trim().toUpperCase().slice(0, 14),
      input.postcard.stampPalette,
      input.postcard.greeting.trim(),
      input.postcard.note.trim(),
      input.postcard.signature.trim(),
      now,
      now
    );
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors
    }
    throw err;
  }

  return getStoryById(id)!;
}

export function updateStory(id: string, input: StoryInput): StoryRecord | null {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = getStoryById(id);
    if (!existing) {
      db.exec('ROLLBACK');
      return null;
    }

    const slug = ensureUniqueSlug(input.slug || input.title, id);
    const now = new Date().toISOString();
    const readTime = input.readTime?.trim() || computeReadTime(input.bodyMarkdown);
    const publishedAt = normalizePublishedAt(input.publishedAt, existing.publishedAt);

    db.prepare(`
      UPDATE stories SET
        slug = ?,
        title = ?,
        title_italic = ?,
        topic = ?,
        status = ?,
        published_at = ?,
        read_time = ?,
        excerpt = ?,
        body_markdown = ?,
        cover_image = ?,
        cover_alt = ?,
        featured = ?,
        featured_order = ?,
        postcard_location = ?,
        postcard_stamp_label = ?,
        postcard_stamp_palette = ?,
        postcard_greeting = ?,
        postcard_note = ?,
        postcard_signature = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      slug,
      input.title.trim(),
      input.titleItalic?.trim() || null,
      input.topic,
      input.status,
      publishedAt,
      readTime,
      input.excerpt.trim(),
      input.bodyMarkdown,
      input.coverImage.trim(),
      input.coverAlt.trim(),
      input.featured ? 1 : 0,
      input.featured && input.featuredOrder ? input.featuredOrder : null,
      input.postcard.location.trim(),
      input.postcard.stampLabel.trim().toUpperCase().slice(0, 14),
      input.postcard.stampPalette,
      input.postcard.greeting.trim(),
      input.postcard.note.trim(),
      input.postcard.signature.trim(),
      now,
      id
    );
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors
    }
    throw err;
  }

  return getStoryById(id);
}

export function deleteStory(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM stories WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

export function getStoryStats(): {
  total: number;
  published: number;
  drafts: number;
  featured: number;
  uploads: number;
} {
  const db = getDb();
  const s = db
    .prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as published,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as drafts,
        SUM(CASE WHEN featured = 1 THEN 1 ELSE 0 END) as featured
      FROM stories
    `)
    .get() as { total: number; published: number | null; drafts: number | null; featured: number | null };
  const m = db.prepare('SELECT COUNT(*) as count FROM media').get() as { count: number };

  return {
    total: s.total || 0,
    published: s.published || 0,
    drafts: s.drafts || 0,
    featured: s.featured || 0,
    uploads: m.count || 0,
  };
}
