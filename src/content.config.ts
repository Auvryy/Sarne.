import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const stampPaletteSchema = z.enum([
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

const stories = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/stories' }),
  schema: z.object({
    title: z.string(),
    titleItalic: z.string().optional(),
    topic: z.enum(['Design', 'Travel', 'Photography', 'Culture', 'Lifestyle']),
    publishedAt: z.coerce.date(),
    readTime: z.string(),
    excerpt: z.string(),
    coverImage: z.string(),
    coverAlt: z.string(),
    featured: z.boolean().default(false),
    featuredOrder: z.number().int().min(1).optional(),
    postcard: z.object({
      location: z.string(),
      stampLabel: z.string(),
      stampPalette: stampPaletteSchema,
      greeting: z.string().default('Dear reader,'),
      note: z.string(),
      signature: z.string().default('— Sarne'),
    }),
  }),
});

export const collections = { stories };
