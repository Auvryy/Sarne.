<script lang="ts">
  import { TOPICS, topicToSlug } from '../config/site';
  import type { StorySummary } from '../lib/stories';
  import { OPEN_SEARCH_EVENT } from '../lib/readingList.svelte';

  interface Props {
    stories: StorySummary[];
  }

  let { stories }: Props = $props();

  let open = $state(false);
  let query = $state('');
  let activeIndex = $state(0);
  let inputEl = $state<HTMLInputElement | null>(null);

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stories.slice(0, 5);
    return stories.filter(
      (s) =>
        s.fullTitle.toLowerCase().includes(q) ||
        s.topic.toLowerCase().includes(q) ||
        s.excerpt.toLowerCase().includes(q) ||
        s.postcard.location.toLowerCase().includes(q)
    );
  });

  $effect(() => {
    const handleOpen = () => {
      open = true;
      query = '';
      activeIndex = 0;
      requestAnimationFrame(() => inputEl?.focus());
    };

    const handleKey = (event: KeyboardEvent) => {
      if (!open) return;
      if (event.key === 'Escape') {
        open = false;
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (filtered.length > 0) activeIndex = (activeIndex + 1) % filtered.length;
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (filtered.length > 0) {
          activeIndex = (activeIndex - 1 + filtered.length) % filtered.length;
        }
      } else if (event.key === 'Enter' && filtered[activeIndex]) {
        event.preventDefault();
        window.location.href = `/stories/${filtered[activeIndex].slug}`;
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
    activeIndex = 0;
  });

  $effect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  });
</script>

{#if open}
  <div
    class="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] sm:pt-[12vh]"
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

    <div class="relative z-10 w-full max-w-[600px] rounded-2xl bg-[#FDFDFC] border border-[#E7E5E4] shadow-[0_24px_64px_rgba(24,24,27,0.18)] overflow-hidden">
      <div class="flex items-center gap-3 px-5 py-4 border-b border-[#E7E5E4]">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" class="text-[#68686E] shrink-0" aria-hidden="true">
          <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.75" />
          <path d="M20 20l-3.8-3.8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
        </svg>
        <input
          bind:this={inputEl}
          bind:value={query}
          type="text"
          placeholder="Search stories, topics, or postcard places..."
          class="w-full bg-transparent text-[16px] text-[#18181B] placeholder:text-[#68686E] focus:outline-none"
        />
        <button
          type="button"
          onclick={() => (open = false)}
          class="shrink-0 text-[12px] font-medium text-[#68686E] border border-[#E7E5E4] rounded-md px-2 py-1 hover:text-[#18181B] hover:border-[#18181B] transition-colors cursor-pointer"
        >
          Esc
        </button>
      </div>

      {#if !query.trim()}
        <div class="px-5 pt-4 pb-2 flex flex-wrap items-center gap-2">
          <span class="text-[12px] text-[#68686E] mr-1">Browse:</span>
          {#each TOPICS as topic}
            <a
              href={`/topics/${topicToSlug(topic)}`}
              class="px-3 py-1 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[13px] text-[#18181B] hover:border-[#18181B] transition-colors"
            >
              {topic}
            </a>
          {/each}
        </div>
      {/if}

      <div class="max-h-[55vh] overflow-y-auto p-2.5">
        {#if filtered.length === 0}
          <div class="py-10 text-center">
            <p class="font-serif text-[20px] text-[#18181B]">No matching stories</p>
            <p class="text-[14px] text-[#68686E] mt-1">Try searching for a topic or city name.</p>
          </div>
        {:else}
          <ul class="space-y-1">
            {#each filtered as story, idx (story.slug)}
              <li>
                <a
                  href={`/stories/${story.slug}`}
                  onmouseenter={() => (activeIndex = idx)}
                  class={`flex items-center gap-4 p-2.5 rounded-xl transition-colors ${
                    idx === activeIndex ? 'bg-[#F5F5F4]' : 'hover:bg-[#F5F5F4]'
                  }`}
                >
                  <img
                    src={story.coverImage}
                    alt={story.coverAlt}
                    class="w-14 h-11 rounded-lg object-cover shrink-0 bg-[#E7E5E4]"
                  />
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 text-[12px] text-[#68686E]">
                      <span class="font-medium text-[#18181B]">{story.topic}</span>
                      <span>·</span>
                      <span>{story.postcard.location}</span>
                    </div>
                    <p class="font-serif text-[19px] leading-snug text-[#18181B] truncate">
                      {story.fullTitle}
                    </p>
                  </div>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 16 16"
                    fill="none"
                    class="text-[#68686E] shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5"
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

      <div class="px-5 py-2.5 border-t border-[#E7E5E4] flex items-center justify-between text-[12px] text-[#68686E]">
        <span>Use ↑ ↓ to navigate · Enter to open</span>
        <span class="tabular-nums">{stories.length} stories</span>
      </div>
    </div>
  </div>
{/if}
