import { SITE } from '../../config/site';
import { getDb } from './db';

export interface SiteSettings {
  siteName: string;
  tagline: string;
  description: string;
  copyright: string;
  authorName: string;
  authorRole: string;
  authorBio: string;
  authorAvatar: string;
  authorLocation: string;
  authorEmail: string;
}

const DEFAULTS: SiteSettings = {
  siteName: SITE.name,
  tagline: SITE.tagline,
  description: SITE.description,
  copyright: SITE.copyright,
  authorName: SITE.author.name,
  authorRole: SITE.author.role,
  authorBio: SITE.author.bio,
  authorAvatar: SITE.author.avatar,
  authorLocation: SITE.author.location,
  authorEmail: SITE.author.email,
};

const KEYS = Object.keys(DEFAULTS) as Array<keyof SiteSettings>;

export function getSiteSettings(): SiteSettings {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const merged: SiteSettings = { ...DEFAULTS };
  for (const row of rows) {
    if ((KEYS as string[]).includes(row.key)) {
      merged[row.key as keyof SiteSettings] = row.value;
    }
  }
  return merged;
}

export function updateSiteSettings(partial: Partial<SiteSettings>): SiteSettings {
  const db = getDb();
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const key of KEYS) {
      if (partial[key] !== undefined) {
        upsert.run(key, String(partial[key]).trim(), now);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors
    }
    throw err;
  }

  return getSiteSettings();
}
