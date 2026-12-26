import type { StorySummary } from './stories';

export const READING_LIST_KEY = 'sarne:reading-list';
export const READING_LIST_EVENT = 'sarne:reading-list-changed';
export const OPEN_READING_LIST_EVENT = 'sarne:open-reading-list';
export const OPEN_SEARCH_EVENT = 'sarne:open-search';
export const OPEN_POSTCARD_EVENT = 'sarne:open-postcard';

export function readSavedSlugs(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(READING_LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

export function writeSavedSlugs(slugs: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const unique = Array.from(new Set(slugs));
    window.localStorage.setItem(READING_LIST_KEY, JSON.stringify(unique));
    window.dispatchEvent(new CustomEvent<string[]>(READING_LIST_EVENT, { detail: unique }));
  } catch {
    // Ignore storage quota or private-mode errors safely.
  }
}

export function isSavedSlug(slug: string): boolean {
  return readSavedSlugs().includes(slug);
}

export function toggleSavedSlug(slug: string): boolean {
  const current = readSavedSlugs();
  const exists = current.includes(slug);
  const next = exists ? current.filter((s) => s !== slug) : [slug, ...current];
  writeSavedSlugs(next);
  return !exists;
}

export function removeSavedSlug(slug: string): void {
  const next = readSavedSlugs().filter((s) => s !== slug);
  writeSavedSlugs(next);
}

export function clearSavedSlugs(): void {
  writeSavedSlugs([]);
}

export function openReadingList(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_READING_LIST_EVENT));
}

export function openSearch(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT));
}

export function openPostcard(story: StorySummary): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<StorySummary>(OPEN_POSTCARD_EVENT, { detail: story }));
}
