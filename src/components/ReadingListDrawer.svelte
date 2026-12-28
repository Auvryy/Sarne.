<script lang="ts">
  import type { StorySummary } from '../lib/stories';
  import {
    clearSavedSlugs,
    OPEN_READING_LIST_EVENT,
    READING_LIST_EVENT,
    readSavedSlugs,
    removeSavedSlug,
    writeSavedSlugs,
  } from '../lib/readingList.svelte';
  import { acquireScrollLock } from '../lib/scrollLock';

  interface Props {
    stories: StorySummary[];
  }

  let { stories }: Props = $props();

  let open = $state(false);
  let savedSlugs = $state<string[]>([]);

  const savedStories = $derived(
    savedSlugs
      .map((slug) => stories.find((s) => s.slug === slug))
      .filter((s): s is StorySummary => Boolean(s))
  );

  function pruneOrphanedSlugs(raw: string[]): string[] {
    const valid = new Set(stories.map((s) => s.slug));
    const pruned = raw.filter((slug) => valid.has(slug));
    if (pruned.length !== raw.length) {
      writeSavedSlugs(pruned);
    }
    return pruned;
  }

  $effect(() => {
    savedSlugs = pruneOrphanedSlugs(readSavedSlugs());

    const sync = (event: Event) => {
      const detail = (event as CustomEvent<string[]>).detail;
      savedSlugs = Array.isArray(detail) ? detail : readSavedSlugs();
    };

    const handleOpen = () => {
      savedSlugs = pruneOrphanedSlugs(readSavedSlugs());
      open = true;
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) open = false;
    };

    window.addEventListener(READING_LIST_EVENT, sync);
    window.addEventListener(OPEN_READING_LIST_EVENT, handleOpen);
    window.addEventListener('storage', sync);
    window.addEventListener('keydown', handleKey);

    return () => {
      window.removeEventListener(READING_LIST_EVENT, sync);
      window.removeEventListener(OPEN_READING_LIST_EVENT, handleOpen);
      window.removeEventListener('storage', sync);
      window.removeEventListener('keydown', handleKey);
    };
  });

  $effect(() => {
    if (!open) return;
    return acquireScrollLock();
  });
</script>

{#if open}
  <div
    class="fixed inset-0 z-50 flex justify-end"
    role="dialog"
    aria-modal="true"
    aria-label="Reading list"
  >
    <!-- Backdrop -->
    <button
      type="button"
      aria-label="Close reading list"
      onclick={() => (open = false)}
      class="absolute inset-0 bg-[#18181B]/35 backdrop-blur-[2px] cursor-default"
    ></button>

    <!-- Slide-over panel -->
    <aside class="relative z-10 w-full max-w-[420px] h-[100dvh] bg-[#FDFDFC] border-l border-[#E7E5E4] shadow-2xl flex flex-col">
      <div class="px-4 sm:px-6 py-4 sm:py-5 border-b border-[#E7E5E4] flex items-center justify-between gap-4">
        <div>
          <h2 class="font-serif text-[26px] leading-tight tracking-[-0.02em] text-[#18181B]">
            Reading list
          </h2>
          <p class="text-[13px] text-[#68686E] mt-0.5 tabular-nums">
            {savedStories.length} {savedStories.length === 1 ? 'saved story' : 'saved stories'}
          </p>
        </div>

        <button
          type="button"
          onclick={() => (open = false)}
          aria-label="Close reading list"
          class="w-11 h-11 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[#18181B] hover:border-[#18181B] transition-colors inline-flex items-center justify-center cursor-pointer"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>
      </div>

      <div class="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 sm:py-5">
        {#if savedStories.length === 0}
          <div class="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-4">
            <div class="w-12 h-12 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] inline-flex items-center justify-center text-[#68686E] mb-4">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <p class="font-serif text-[21px] text-[#18181B]">Nothing saved yet</p>
            <p class="text-[14px] text-[#68686E] mt-2 max-w-[260px] leading-relaxed">
              Bookmark any story to keep it here for a quieter moment. Saved locally in your browser.
            </p>
          </div>
        {:else}
          <ul class="divide-y divide-[#E7E5E4]">
            {#each savedStories as story (story.slug)}
              <li class="py-4 first:pt-0 flex items-start gap-3 sm:gap-4">
                <a
                  href={`/stories/${story.slug}`}
                  class="shrink-0 w-16 sm:w-20 aspect-[4/3] rounded-lg overflow-hidden bg-[#F5F5F4] block"
                >
                  <img
                    src={story.coverImage}
                    alt={story.coverAlt}
                    class="w-full h-full object-cover"
                    loading="lazy"
                  />
                </a>

                <div class="min-w-0 flex-1">
                  <p class="text-[12px] font-medium text-[#18181B]">{story.topic}</p>
                  <a
                    href={`/stories/${story.slug}`}
                    class="font-serif text-[17px] sm:text-[18px] leading-[1.25] text-[#18181B] hover:opacity-70 transition-opacity line-clamp-2 mt-1"
                  >
                    {story.fullTitle}
                  </a>
                  <p class="text-[12px] text-[#68686E] mt-1.5">
                    {story.formattedDate} · {story.readTime}
                  </p>
                </div>

                <button
                  type="button"
                  onclick={() => removeSavedSlug(story.slug)}
                  aria-label={`Remove ${story.fullTitle}`}
                  title="Remove"
                  class="shrink-0 w-10 h-10 -mr-2 rounded-full text-[#68686E] hover:text-[#18181B] hover:bg-[#F5F5F4] transition-colors inline-flex items-center justify-center cursor-pointer"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                  </svg>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </div>

      {#if savedStories.length > 0}
        <div class="px-4 sm:px-6 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#E7E5E4] flex items-center justify-between gap-3">
          <button
            type="button"
            onclick={() => clearSavedSlugs()}
            class="min-h-11 px-2 -ml-2 text-[14px] font-medium text-[#68686E] hover:text-[#18181B] transition-colors cursor-pointer"
          >
            Clear all
          </button>
          <button
            type="button"
            onclick={() => (open = false)}
            class="rounded-full bg-[#18181B] text-[#FDFDFC] px-5 h-11 text-[14px] font-medium hover:opacity-88 transition-opacity cursor-pointer"
          >
            Done
          </button>
        </div>
      {/if}
    </aside>
  </div>
{/if}
