import type { APIRoute } from 'astro';
import { getDb } from '../../lib/server/db';
import { formatIsoDate, formatIsoDateTime, normalizePublishedAt } from '../../lib/server/storiesRepo';
import type { Topic } from '../../config/site';
import type { StampPalette } from '../../lib/stories';

interface SearchRow {
  slug: string;
  title: string;
  title_italic: string | null;
  topic: Topic;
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
}

function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[postcard\]/gi, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeSnippet(text: string, queryLower: string): string | undefined {
  const plain = stripMarkdown(text);
  const idx = plain.toLowerCase().indexOf(queryLower);
  if (idx < 0) return undefined;
  const start = Math.max(0, idx - 36);
  const end = Math.min(plain.length, idx + queryLower.length + 72);
  let snippet = plain.slice(start, end).trim();
  if (start > 0) snippet = `…${snippet}`;
  if (end < plain.length) snippet = `${snippet}…`;
  return snippet;
}

export const GET: APIRoute = async ({ url }) => {
  const rawQuery = (url.searchParams.get('q') || '').trim().slice(0, 120);
  const db = getDb();

  let rows: SearchRow[];
  if (!rawQuery) {
    rows = db
      .prepare(
        `SELECT slug, title, title_italic, topic, published_at, read_time, excerpt,
                body_markdown, cover_image, cover_alt, featured, featured_order,
                postcard_location, postcard_stamp_label, postcard_stamp_palette,
                postcard_greeting, postcard_note, postcard_signature
         FROM stories
         WHERE status = 'published'
         ORDER BY published_at DESC, updated_at DESC
         LIMIT 6`
      )
      .all() as unknown as SearchRow[];
  } else {
    const q = `%${rawQuery.toLowerCase()}%`;
    rows = db
      .prepare(
        `SELECT slug, title, title_italic, topic, published_at, read_time, excerpt,
                body_markdown, cover_image, cover_alt, featured, featured_order,
                postcard_location, postcard_stamp_label, postcard_stamp_palette,
                postcard_greeting, postcard_note, postcard_signature
         FROM stories
         WHERE status = 'published'
           AND (
             LOWER(title) LIKE ?
             OR LOWER(COALESCE(title_italic, '')) LIKE ?
             OR LOWER(topic) LIKE ?
             OR LOWER(excerpt) LIKE ?
             OR LOWER(postcard_location) LIKE ?
             OR LOWER(body_markdown) LIKE ?
           )
         ORDER BY
           CASE
             WHEN LOWER(title) LIKE ? THEN 0
             WHEN LOWER(topic) LIKE ? OR LOWER(postcard_location) LIKE ? THEN 1
             ELSE 2
           END,
           published_at DESC
         LIMIT 12`
      )
      .all(q, q, q, q, q, q, q, q, q) as unknown as SearchRow[];
  }

  const queryLower = rawQuery.toLowerCase();
  const results = rows.map((row) => {
    const titleItalic = row.title_italic || undefined;
    const fullTitle = titleItalic ? `${row.title} ${titleItalic}` : row.title;
    const titleHit = queryLower ? fullTitle.toLowerCase().includes(queryLower) : false;
    const bodySnippet =
      queryLower && !titleHit
        ? makeSnippet(row.excerpt, queryLower) || makeSnippet(row.body_markdown, queryLower)
        : undefined;

    return {
      slug: row.slug,
      title: row.title,
      titleItalic,
      fullTitle,
      topic: row.topic,
      publishedAt: normalizePublishedAt(row.published_at),
      formattedDate: formatIsoDate(row.published_at),
      formattedDateTime: formatIsoDateTime(row.published_at),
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
      snippet: bodySnippet,
    };
  });

  return new Response(JSON.stringify({ results }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
};
