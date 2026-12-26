import { z } from 'astro:content';

export const topicSchema = z.enum(['Design', 'Travel', 'Photography', 'Culture', 'Lifestyle']);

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

const safeImageUrl = z
  .string()
  .trim()
  .min(1)
  .max(400)
  .refine(
    (val) => val.startsWith('/') || /^https?:\/\//i.test(val),
    'Image URL must be a relative path or http(s) URL.'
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
    .regex(/^\d{4}-\d{2}-\d{2}([T\s]\d{2}:\d{2})?/, 'Use YYYY-MM-DD or YYYY-MM-DDTHH:mm format'),
  readTime: z.string().trim().max(32).optional(),
  excerpt: z.string().trim().max(500).default(''),
  bodyMarkdown: z.string().max(120_000).default(''),
  coverImage: safeImageUrl.default('/images/placeholder-design.svg'),
  coverAlt: z.string().trim().max(240).default(''),
  featured: z.boolean().default(false),
  featuredOrder: z.number().int().min(1).max(20).optional().nullable(),
  postcard: z.object({
    location: z.string().trim().min(1, 'Postcard location is required').max(80),
    stampLabel: z.string().trim().min(1, 'Stamp label is required').max(20),
    stampPalette: stampPaletteSchema,
    greeting: z.string().trim().min(1).max(80).default('Dear reader,'),
    note: z.string().trim().min(1, 'Postcard note is required').max(360),
    signature: z.string().trim().min(1).max(60).default('— Sarne'),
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
  authorEmail: z.string().trim().max(120),
});

export const loginInputSchema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(256),
});
