<script lang="ts">
  import { TOPICS, topicToSlug } from '../config/site';
  import type { StorySummary } from '../lib/stories';
  import { OPEN_SEARCH_EVENT } from '../lib/readingList.svelte';
  import { acquireScrollLock } from '../lib/scrollLock';

  interface SearchResult extends StorySummary {
    snippet?: string;
  }

  interface Props {
    stories: StorySummary[];
  }

  let { stories }: Props = $props();

  let open = $state(false);
  let query = $state('');
  let activeIndex = $state(-1);
  let inputEl = $state<HTMLInputElement | null>(null);
  let remoteResults = $state<SearchResult[] | null>(null);
  let searching = $state(false);

  const localResults = $derived.by<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stories.slice(0, 5);
    return stories.filter(
      (s) =>
        s.fullTitle.toLowerCase().includes(q) ||
        s.topic.toLowerCase().includes(q) ||
        s.excerpt.toLowerCase().includes(q)
    );
  });

  const displayedResults = $derived(
    query.trim() && remoteResults !== null ? remoteResults : localResults
  );

  // Debounced full-text SQLite search (matches full essay body + returns snippets)
  $effect(() => {
    if (!open) return;
    const q = query.trim();
    remoteResults = null;
    if (!q) {
      searching = false;
      return;
    }

    const controller = new AbortController();
    searching = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { results?: SearchResult[] };
          if (Array.isArray(data.results)) {
            remoteResults = data.results;
          }
        }
      } catch {
        // Ignore aborts; keep instant local results visible.
      } finally {
        if (!controller.signal.aborted) searching = false;
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  });

  $effect(() => {
    const handleOpen = () => {
      open = true;
      query = '';
      remoteResults = null;
      activeIndex = -1;
      requestAnimationFrame(() => inputEl?.focus());
    };

    const handleKey = (event: KeyboardEvent) => {
      if (!open) return;
      if (event.key === 'Escape') {
        open = false;
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (displayedResults.length > 0) {
          activeIndex = activeIndex < 0 ? 0 : (activeIndex + 1) % displayedResults.length;
        }
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (displayedResults.length > 0) {
          activeIndex = activeIndex <= 0 ? displayedResults.length - 1 : activeIndex - 1;
        }
      } else if (
        event.key === 'Enter' &&
        document.activeElement === inputEl &&
        displayedResults[activeIndex >= 0 ? activeIndex : 0]
      ) {
        event.preventDefault();
        window.location.href = `/stories/${displayedResults[activeIndex >= 0 ? activeIndex : 0].slug}`;
      }
    };

    window.addEventListener(OPEN_SEARCH_EVENT, handleOpen);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener(OPEN_SEARCH_EVENT, handleOpen);
      window.removeEventListener('keydown', handleKey);
    };
  });

  $effect(() => {
    query;
    activeIndex = -1;
  });

  $effect(() => {
    const len = displayedResults.length;
    if (len === 0) activeIndex = -1;
    else if (activeIndex >= len) activeIndex = len - 1;
  });

  $effect(() => {
    if (!open) return;
    return acquireScrollLock();
  });

  function clearQuery() {
    query = '';
    remoteResults = null;
    activeIndex = -1;
    inputEl?.focus();
  }
</script>

{#if open}
  <div
    class="fixed inset-0 z-50 flex items-start justify-center p-3 sm:px-4 pt-3 sm:pt-[10dvh] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    role="dialog"
    aria-modal="true"
    aria-label="Search stories"
  >
    <button
      type="button"
      aria-label="Close search"
      onclick={() => (open = false)}
      class="absolute inset-0 bg-[#18181B]/45 backdrop-blur-xs cursor-default"
    ></button>

    <div class="relative z-10 w-full max-w-[600px] max-h-[calc(100dvh-1.5rem)] sm:max-h-[80dvh] flex flex-col rounded-2xl bg-[#FDFDFC] border border-[#E7E5E4] shadow-[0_24px_64px_rgba(24,24,27,0.18)] overflow-hidden">
      <div class="shrink-0 flex items-center gap-2.5 sm:gap-3 px-4 sm:px-5 py-3 sm:py-4 border-b border-[#E7E5E4]">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" class="text-[#68686E] shrink-0" aria-hidden="true">
          <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.75" />
          <path d="M20 20l-3.8-3.8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
        </svg>
        <input
          bind:this={inputEl}
          bind:value={query}
          type="text"
          placeholder="Search stories or topics..."
          class="w-full min-w-0 bg-transparent text-[16px] text-[#18181B] placeholder:text-[#68686E] focus:outline-none"
        />
        {#if query}
          <button
            type="button"
            onclick={clearQuery}
            aria-label="Clear search"
            class="shrink-0 h-8 px-2.5 rounded-full bg-[#F5F5F4] text-[12px] font-medium text-[#52525B] hover:text-[#18181B] transition-colors inline-flex items-center justify-center cursor-pointer"
          >
            Clear
          </button>
        {/if}
        <button
          type="button"
          onclick={() => (open = false)}
          aria-label="Close search"
          class="shrink-0 w-10 h-10 -mr-1 rounded-full text-[#18181B] hover:bg-[#F5F5F4] transition-colors inline-flex items-center justify-center cursor-pointer [@media(hover:hover)_and_(pointer:fine)]:hidden"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
          </svg>
        </button>
        <button
          type="button"
          onclick={() => (open = false)}
          aria-label="Close search"
          class="hidden [@media(hover:hover)_and_(pointer:fine)]:inline-flex shrink-0 items-center h-8 px-2.5 text-[12px] font-medium text-[#68686E] border border-[#E7E5E4] rounded-md hover:text-[#18181B] hover:border-[#18181B] transition-colors cursor-pointer"
        >
          Esc
        </button>
      </div>

      {#if !query.trim()}
        <div class="shrink-0 px-4 sm:px-5 pt-3 pb-2 space-y-2">
          <p class="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68686E]">Browse topics</p>
          <div class="flex flex-wrap items-center gap-2">
            {#each TOPICS as topic}
              <a
                href={`/topics/${topicToSlug(topic)}`}
                class="min-h-10 px-3.5 inline-flex items-center rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[13px] text-[#18181B] hover:border-[#18181B] transition-colors"
              >
                {topic}
              </a>
            {/each}
          </div>
        </div>
      {/if}

      <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 sm:p-2.5">
        {#if displayedResults.length === 0}
          <div class="py-10 text-center">
            <p class="font-serif text-[20px] text-[#18181B]">
              {searching ? 'Searching stories…' : 'No matching stories'}
            </p>
            <p class="text-[14px] text-[#68686E] mt-1">
              {searching ? 'Checking full article text.' : 'Try searching for a keyword or topic.'}
            </p>
          </div>
        {:else}
          <ul class="space-y-1">
            {#each displayedResults as story, idx (story.slug)}
              <li>
                <a
                  href={`/stories/${story.slug}`}
                  onmouseenter={() => (activeIndex = idx)}
                  class={`flex items-start gap-3 sm:gap-4 p-2.5 rounded-xl transition-colors ${
                    idx === activeIndex ? 'bg-[#F5F5F4]' : 'hover:bg-[#F5F5F4]'
                  }`}
                >
                  <img
                    src={story.coverImage}
                    alt={story.coverAlt}
                    class="w-14 h-11 rounded-lg object-cover shrink-0 bg-[#E7E5E4] mt-0.5"
                  />
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 text-[12px] text-[#68686E]">
                      <span class="font-medium text-[#18181B] shrink-0">{story.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span class="truncate">{story.formattedDate}</span>
                    </div>
                    <p class="font-serif text-[17px] sm:text-[19px] leading-snug text-[#18181B] line-clamp-2 mt-0.5">
                      {story.fullTitle}
                    </p>
                    {#if story.snippet}
                      <p class="text-[12px] text-[#68686E] line-clamp-2 mt-1 leading-relaxed">
                        {story.snippet}
                      </p>
                    {/if}
                  </div>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 16 16"
                    fill="none"
                    class="text-[#68686E] shrink-0 mt-3"
                    aria-hidden="true"
                  >
                    <path
                      d="M3.5 8H12.5M12.5 8L8.5 4M12.5 8L8.5 12"
                      stroke="currentColor"
                      stroke-width="1.4"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </a>
              </li>
            {/each}
          </ul>
        {/if}
      </div>

      <div class="shrink-0 px-4 sm:px-5 py-2.5 border-t border-[#E7E5E4] flex items-center justify-between text-[12px] text-[#68686E]">
        <span class="hidden [@media(hover:hover)_and_(pointer:fine)]:inline">Use ↑ ↓ to navigate · Enter to open</span>
        <span class="[@media(hover:hover)_and_(pointer:fine)]:hidden">Tap a story to open</span>
        <span class="tabular-nums">
          {#if searching}
            Searching…
          {:else if query.trim()}
            {displayedResults.length} {displayedResults.length === 1 ? 'result' : 'results'}
          {:else if stories.length > displayedResults.length}
            Showing {displayedResults.length} of {stories.length}
          {:else}
            {stories.length} stories
          {/if}
        </span>
      </div>
    </div>
  </div>
{/if}
