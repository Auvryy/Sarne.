import { getCollection, type CollectionEntry } from 'astro:content';
import type { Topic } from '../config/site';

export type StampPalette =
  | 'alpine'
  | 'terracotta'
  | 'coastal'
  | 'ceramic'
  | 'gallery'
  | 'camera'
  | 'morning'
  | 'listening'
  | 'botanical';

export interface PostcardData {
  location: string;
  stampLabel: string;
  stampPalette: StampPalette;
  greeting: string;
  note: string;
  signature: string;
}

export interface StorySummary {
  slug: string;
  title: string;
  titleItalic?: string;
  fullTitle: string;
  topic: Topic;
  publishedAt: string;
  formattedDate: string;
  formattedDateTime: string;
  readTime: string;
  excerpt: string;
  coverImage: string;
  coverAlt: string;
  featured: boolean;
  featuredOrder?: number;
  postcard: PostcardData;
}

export function normalizeSlug(id: string): string {
  return id.replace(/\.mdx?$/, '');
}

export function formatEditorialDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatEditorialDateTime(date: Date): string {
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

export function toStorySummary(entry: CollectionEntry<'stories'>): StorySummary {
  const slug = normalizeSlug(entry.id);
  const {
    title,
    titleItalic,
    topic,
    publishedAt,
    readTime,
    excerpt,
    coverImage,
    coverAlt,
    featured,
    featuredOrder,
    postcard,
  } = entry.data;

  return {
    slug,
    title,
    titleItalic,
    fullTitle: titleItalic ? `${title} ${titleItalic}` : title,
    topic,
    publishedAt: publishedAt.toISOString(),
    formattedDate: formatEditorialDate(publishedAt),
    formattedDateTime: formatEditorialDateTime(publishedAt),
    readTime,
    excerpt,
    coverImage,
    coverAlt,
    featured,
    featuredOrder,
    postcard,
  };
}

export async function getAllStoryEntries(): Promise<CollectionEntry<'stories'>[]> {
  const entries = await getCollection('stories');
  return entries.sort((a, b) => b.data.publishedAt.getTime() - a.data.publishedAt.getTime());
}

export async function getAllStories(): Promise<StorySummary[]> {
  const entries = await getAllStoryEntries();
  return entries.map(toStorySummary);
}

export async function getFeaturedStories(): Promise<StorySummary[]> {
  const all = await getAllStories();
  return all
    .filter((s) => s.featured)
    .sort((a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99));
}

export function getTopicCounts(stories: StorySummary[]): Record<Topic, number> {
  const counts: Record<Topic, number> = {
    Design: 0,
    Travel: 0,
    Photography: 0,
    Culture: 0,
    Lifestyle: 0,
  };
  for (const story of stories) {
    counts[story.topic] += 1;
  }
  return counts;
}
