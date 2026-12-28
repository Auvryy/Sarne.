import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const stories = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/stories' }),
  schema: z.object({
    title: z.string(),
    titleItalic: z.string().optional(),
    topic: z.enum(['Design', 'Tooling', 'Security', 'Systems', 'Notes']),
    publishedAt: z.coerce.date(),
    readTime: z.string(),
    excerpt: z.string(),
    coverImage: z.string(),
    coverAlt: z.string(),
    featured: z.boolean().default(false),
    featuredOrder: z.number().int().min(1).optional(),
  }),
});

export const collections = { stories };
