import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getDataDir, getUploadsDir } from './env';

let dbInstance: DatabaseSync | null = null;
let dbPathLoaded = '';
let dbStatKeyLoaded = '';

function parseSimpleYamlFrontmatter(raw: string): { data: Record<string, unknown>; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw.trim() };

  const yaml = match[1];
  const body = match[2];
  const data: Record<string, unknown> = {};
  let currentNestedKey: string | null = null;

  for (const rawLine of yaml.split(/\r?\n/)) {
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;
    const isIndented = /^\s+/.test(rawLine);
    const trimmed = rawLine.trim();
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) continue;

    const key = trimmed.slice(0, colonIdx).trim();
    let value = trimmed.slice(colonIdx + 1).trim();

    if (value === '') {
      data[key] = {};
      currentNestedKey = key;
      continue;
    }

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    let parsed: unknown = value;
    if (value === 'true') parsed = true;
    else if (value === 'false') parsed = false;
    else if (/^\d+$/.test(value)) parsed = Number(value);

    if (isIndented && currentNestedKey && typeof data[currentNestedKey] === 'object' && data[currentNestedKey] !== null) {
      (data[currentNestedKey] as Record<string, unknown>)[key] = parsed;
    } else {
      currentNestedKey = null;
      data[key] = parsed;
    }
  }

  return { data, body: body.trim() };
}

function cleanSeedMarkdown(body: string): string {
  // Strip any legacy MDX postcard imports, JSX callouts, or standalone [postcard] markers.
  return body
    .replace(/^import\s+PostcardCallout\s+from\s+['"][^'"]+['"];\s*\r?\n?/gm, '')
    .replace(/<PostcardCallout[\s\S]*?\/>/g, '')
    .replace(/^\s*\[postcard\]\s*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function seedStoriesIfEmpty(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) as count FROM stories').get() as { count: number };
  if (row.count > 0) return;

  const storiesDir = path.resolve(process.cwd(), 'src/content/stories');
  if (!fs.existsSync(storiesDir)) return;

  const files = fs
    .readdirSync(storiesDir)
    .filter((f) => f.endsWith('.mdx') || f.endsWith('.md'))
    .sort();

  const insert = db.prepare(`
    INSERT OR IGNORE INTO stories (
      id, slug, title, title_italic, topic, status, published_at, read_time,
      excerpt, body_markdown, cover_image, cover_alt, featured, featured_order,
      created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, 'published', ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?
    )
  `);

  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const file of files) {
      const slug = file.replace(/\.mdx?$/, '');
      const raw = fs.readFileSync(path.join(storiesDir, file), 'utf8');
      const { data, body } = parseSimpleYamlFrontmatter(raw);
      const rawDate = String(data.publishedAt || now.slice(0, 16)).trim();
      const fullMatch = rawDate.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})/);
      const publishedDate = fullMatch
        ? `${fullMatch[1]}T${fullMatch[2]}`
        : `${rawDate.slice(0, 10)}T09:00`;

      insert.run(
        slug,
        slug,
        String(data.title || slug),
        data.titleItalic ? String(data.titleItalic) : null,
        String(data.topic || 'Notes'),
        publishedDate,
        String(data.readTime || '1 min read'),
        String(data.excerpt || ''),
        cleanSeedMarkdown(body),
        String(data.coverImage || '/images/projects/auvry-board.webp'),
        String(data.coverAlt || `Cover image for ${String(data.title || slug)}.`),
        data.featured ? 1 : 0,
        typeof data.featuredOrder === 'number' ? data.featuredOrder : null,
        now,
        now
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback failure
    }
    throw err;
  }
}

const SEEDED_STORY_SLUGS = [
  'auvry-portfolio',
  'bagooph-marketplace',
  'formue-design-workbench',
  'snarx-mcp-sandbox',
  'starting-sarne',
  'surios-road-hazards',
  'xagy-terminal-ui',
  'zeezty-drink-shop',
] as const;

const SEEDED_BODY_CORRECTIONS: Record<string, ReadonlyArray<readonly [string, string]>> = {
  'bagooph-marketplace': [
    [
      'separate Flutter mobile apps for riders and logistics staff.',
      'separate Flutter mobile apps for buyers, riders, and logistics staff.',
    ],
    [
      'text="Explore the BagooPH Laravel and Flutter platform repository."',
      'text="Explore the BagooPH Laravel backend, React web portals, and mobile API repository."',
    ],
  ],
  'snarx-mcp-sandbox': [
    [
      'Everything fails closed: if a tool tries something it should not do, it gets blocked right away.',
      'The Linux sandbox fails closed, and the default enforce mode blocks credential reads and mid-session tool changes while stripping hidden Unicode injections and alerting on runaway error loops.',
    ],
  ],
  'formue-design-workbench': [
    [
      'because I got tired of fixing the same layout mistakes over and over when asking coding agents to build a UI. The pages always worked, but the spacing, borders, and colors often felt loud or generic.',
      'because I got tired of fixing the same layout mistakes—random purple buttons, cramped boxes, and inconsistent borders—when asking coding agents to build a UI.',
    ],
    [
      'and the export step to work with zero sign-up.',
      'and exporting specs and tokens to keep working with zero sign-up.',
    ],
  ],
};

function estimateReadTime(markdown: string): string {
  const words = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s*\[(?:postcard|button\s+[^\]]+)\]\s*$/gim, ' ')
    .replace(/[#>*_`[\]()!-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 200));
  return `${mins} min read`;
}

function syncVerifiedSeedCorrections(db: DatabaseSync): void {
  const placeholders = SEEDED_STORY_SLUGS.map(() => '?').join(', ');
  const rows = db
    .prepare(`SELECT slug, read_time, body_markdown FROM stories WHERE slug IN (${placeholders})`)
    .all(...SEEDED_STORY_SLUGS) as Array<{
    slug: string;
    read_time: string;
    body_markdown: string;
  }>;

  const pending: Array<{ slug: string; body: string; readTime: string }> = [];

  for (const row of rows) {
    let nextBody = row.body_markdown;
    const corrections = SEEDED_BODY_CORRECTIONS[row.slug] ?? [];
    for (const [oldText, newText] of corrections) {
      if (nextBody.includes(oldText)) {
        nextBody = nextBody.replace(oldText, newText);
      }
    }

    const nextReadTime =
      row.read_time === '2 min read' && estimateReadTime(nextBody) === '1 min read'
        ? '1 min read'
        : row.read_time;

    if (nextBody !== row.body_markdown || nextReadTime !== row.read_time) {
      pending.push({ slug: row.slug, body: nextBody, readTime: nextReadTime });
    }
  }

  if (pending.length === 0) return;

  const update = db.prepare(`
    UPDATE stories
    SET body_markdown = ?, read_time = ?, updated_at = ?
    WHERE slug = ?
  `);
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const item of pending) {
      update.run(item.body, item.readTime, now, item.slug);
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback failure
    }
    throw err;
  }
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS stories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      title_italic TEXT,
      topic TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      published_at TEXT NOT NULL,
      read_time TEXT NOT NULL,
      excerpt TEXT NOT NULL DEFAULT '',
      body_markdown TEXT NOT NULL DEFAULT '',
      cover_image TEXT NOT NULL DEFAULT '/images/projects/auvry-board.webp',
      cover_alt TEXT NOT NULL DEFAULT '',
      featured INTEGER NOT NULL DEFAULT 0,
      featured_order INTEGER,
      postcard_location TEXT NOT NULL DEFAULT 'Philippines',
      postcard_stamp_label TEXT NOT NULL DEFAULT 'SARNE',
      postcard_stamp_palette TEXT NOT NULL DEFAULT 'alpine',
      postcard_greeting TEXT NOT NULL DEFAULT 'Hey there,',
      postcard_note TEXT NOT NULL DEFAULT '',
      postcard_signature TEXT NOT NULL DEFAULT '— Andy',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_stories_status_date
      ON stories (status, published_at DESC);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      csrf_token TEXT NOT NULL,
      username TEXT NOT NULL,
      ip TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS login_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip TEXT NOT NULL,
      username TEXT NOT NULL,
      success INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_login_attempts_lookup
      ON login_attempts (ip, created_at DESC);

    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL UNIQUE,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event TEXT NOT NULL,
      actor TEXT NOT NULL,
      ip TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_logs_created
      ON audit_logs (created_at DESC);
  `);
}

function readStatKey(filePath: string): string {
  try {
    const stat = fs.statSync(filePath);
    return `${stat.dev}:${stat.ino}`;
  } catch {
    return '';
  }
}

export function getDb(): DatabaseSync {
  const dataDir = getDataDir();
  const uploadsDir = getUploadsDir();
  const dbPath = path.join(dataDir, 'sarne.db');

  if (dbInstance && dbPathLoaded === dbPath) {
    const currentStatKey = readStatKey(dbPath);
    if (currentStatKey && currentStatKey === dbStatKeyLoaded) {
      return dbInstance;
    }
    // DB file was deleted, reset, or replaced on disk — close stale handle and reopen.
    try {
      dbInstance.close();
    } catch {
      // Ignore close errors on stale handle
    }
    dbInstance = null;
    dbPathLoaded = '';
    dbStatKeyLoaded = '';
  } else if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // Ignore close errors on previous handle
    }
    dbInstance = null;
    dbPathLoaded = '';
    dbStatKeyLoaded = '';
  }

  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });

  const db = new DatabaseSync(dbPath);
  initSchema(db);
  seedStoriesIfEmpty(db);
  syncVerifiedSeedCorrections(db);

  dbInstance = db;
  dbPathLoaded = dbPath;
  dbStatKeyLoaded = readStatKey(dbPath);
  return db;
}
