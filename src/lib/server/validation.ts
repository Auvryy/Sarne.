import { z } from 'astro:content';

export const topicSchema = z.enum(['Design', 'Tooling', 'Security', 'Systems', 'Notes']);

export const stampPaletteSchema = z.enum([
  'alpine',
  'terracotta',
  'coastal',
  'ceramic',
  'gallery',
  'camera',
  'morning',
  'listening',
  'botanical',
]);

function isValidImageUrl(val: string): boolean {
  if (!val || /[\s\\]|[\u0000-\u001f]/.test(val)) return false;
  const pathOnly = val.split(/[?#]/, 1)[0]?.toLowerCase() || '';
  if (pathOnly.endsWith('.mp4') || pathOnly.endsWith('.webm')) return false;
  if (val.startsWith('/')) {
    return !val.startsWith('//') && !val.startsWith('/\\');
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidCalendarDateTime(val: string): boolean {
  const match = val.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2}))?$/);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const hh = match[4] !== undefined ? Number(match[4]) : 0;
  const mm = match[5] !== undefined ? Number(match[5]) : 0;
  if (y < 1970 || y > 2100) return false;
  if (m < 1 || m > 12) return false;
  if (d < 1 || d > 31) return false;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

function isValidContactValue(val: string): boolean {
  if (val === '') return true;
  if (/[\s\u0000-\u001f]/.test(val)) return false;
  if (/^https:\/\//i.test(val)) {
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }
  // Strict plain email without query/header parameters (?subject=, etc.)
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(val);
}

const safeImageUrl = z
  .string()
  .trim()
  .min(1)
  .max(400)
  .refine(
    isValidImageUrl,
    'Image URL must be a local path (not a video) or valid https:// URL.'
  );

export const storyInputSchema = z.object({
  slug: z.string().trim().max(100).optional(),
  title: z.string().trim().min(1, 'Title is required').max(160),
  titleItalic: z.string().trim().max(120).optional().nullable(),
  topic: topicSchema,
  status: z.enum(['draft', 'published']),
  publishedAt: z
    .string()
    .trim()
    .max(25)
    .regex(/^\d{4}-\d{2}-\d{2}([T\s]\d{2}:\d{2})?$/, 'Use YYYY-MM-DD or YYYY-MM-DDTHH:mm format')
    .refine(isValidCalendarDateTime, 'Enter a real calendar date and time (HH:mm).'),
  readTime: z.string().trim().max(32).optional(),
  excerpt: z.string().trim().max(500).default(''),
  bodyMarkdown: z.string().max(120_000).default(''),
  coverImage: safeImageUrl.default('/images/projects/auvry-board.webp'),
  coverAlt: z.string().trim().max(240).default(''),
  featured: z.boolean().default(false),
  featuredOrder: z.number().int().min(1).max(20).optional().nullable(),
  postcard: z.object({
    location: z.string().trim().min(1, 'Postcard location is required').max(80),
    stampLabel: z.string().trim().min(1, 'Stamp label is required').max(14),
    stampPalette: stampPaletteSchema,
    greeting: z.string().trim().min(1).max(80).default('Hey there,'),
    note: z.string().trim().min(1, 'Postcard note is required').max(360),
    signature: z.string().trim().min(1).max(60).default('— Andy'),
  }),
});

export const settingsInputSchema = z.object({
  siteName: z.string().trim().min(1).max(60),
  tagline: z.string().trim().max(180),
  description: z.string().trim().max(320),
  copyright: z.string().trim().min(1).max(80),
  authorName: z.string().trim().min(1).max(60),
  authorRole: z.string().trim().max(80),
  authorBio: z.string().trim().max(500),
  authorAvatar: safeImageUrl,
  authorLocation: z.string().trim().max(80),
  authorEmail: z
    .string()
    .trim()
    .max(120)
    .refine(isValidContactValue, 'Enter a valid email address or https:// URL.'),
});

export const loginInputSchema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(256),
});
