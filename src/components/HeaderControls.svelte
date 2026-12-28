<script lang="ts">
  import { TOPICS, topicToSlug, type Topic } from '../config/site';
  import {
    OPEN_READING_LIST_EVENT,
    OPEN_SEARCH_EVENT,
    openReadingList,
    openSearch,
    READING_LIST_EVENT,
    readSavedSlugs,
  } from '../lib/readingList.svelte';
  import { acquireScrollLock } from '../lib/scrollLock';

  interface Props {
    currentPath?: string;
    topicCounts: Record<Topic, number>;
  }

  let { currentPath = '/', topicCounts }: Props = $props();

  let savedCount = $state(0);
  let topicsOpen = $state(false);
  let mobileMenuOpen = $state(false);
  let dropdownEl = $state<HTMLDivElement | null>(null);

  const isHome = $derived(currentPath === '/' || currentPath === '');
  const isTopics = $derived(currentPath.startsWith('/topics'));
  const isAbout = $derived(currentPath.startsWith('/about'));

  $effect(() => {
    savedCount = readSavedSlugs().length;

    const sync = (event: Event) => {
      const detail = (event as CustomEvent<string[]>).detail;
      savedCount = Array.isArray(detail) ? detail.length : readSavedSlugs().length;
    };

    const hasActiveDialog = () =>
      Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));

    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (hasActiveDialog()) return;
        mobileMenuOpen = false;
        topicsOpen = false;
        openSearch();
      } else if (
        event.key === '/' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        if (hasActiveDialog()) return;
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (
          tag !== 'input' &&
          tag !== 'textarea' &&
          tag !== 'select' &&
          !target?.isContentEditable
        ) {
          event.preventDefault();
          mobileMenuOpen = false;
          topicsOpen = false;
          openSearch();
        }
      } else if (event.key === 'Escape') {
        topicsOpen = false;
        mobileMenuOpen = false;
      }
    };

    const closeMenus = () => {
      topicsOpen = false;
      mobileMenuOpen = false;
    };

    const onDocClick = (event: MouseEvent) => {
      if (topicsOpen && dropdownEl && !dropdownEl.contains(event.target as Node)) {
        topicsOpen = false;
      }
    };

    const desktopMq = window.matchMedia('(min-width: 768px)');
    const onMqChange = (event: MediaQueryListEvent) => {
      if (event.matches) mobileMenuOpen = false;
    };

    window.addEventListener(READING_LIST_EVENT, sync);
    window.addEventListener(OPEN_SEARCH_EVENT, closeMenus);
    window.addEventListener(OPEN_READING_LIST_EVENT, closeMenus);
    window.addEventListener('storage', sync);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onDocClick);
    desktopMq.addEventListener('change', onMqChange);

    return () => {
      window.removeEventListener(READING_LIST_EVENT, sync);
      window.removeEventListener(OPEN_SEARCH_EVENT, closeMenus);
      window.removeEventListener(OPEN_READING_LIST_EVENT, closeMenus);
      window.removeEventListener('storage', sync);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onDocClick);
      desktopMq.removeEventListener('change', onMqChange);
    };
  });

  $effect(() => {
    if (!mobileMenuOpen) return;
    return acquireScrollLock();
  });
</script>

<!-- Center desktop navigation (positioned cleanly on grid) -->
<nav
  aria-label="Primary"
  class="hidden md:flex items-center gap-7 justify-self-center text-[15px] text-[#18181B]"
>
  <a
    href="/"
    class={`relative py-1 transition-opacity hover:opacity-70 ${
      isHome ? 'font-medium after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-[1.5px] after:bg-[#18181B]' : 'font-normal text-[#3F3F46]'
    }`}
  >
    Home
  </a>

  <div class="relative" bind:this={dropdownEl}>
    <button
      type="button"
      onclick={() => (topicsOpen = !topicsOpen)}
      aria-expanded={topicsOpen}
      aria-haspopup="menu"
      class={`inline-flex items-center gap-1 py-1 cursor-pointer transition-opacity hover:opacity-70 relative ${
        isTopics ? 'font-medium after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-[1.5px] after:bg-[#18181B]' : 'font-normal text-[#3F3F46]'
      }`}
    >
      <span>Topics</span>
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        class={`transition-transform duration-150 ${topicsOpen ? 'rotate-180' : ''}`}
        aria-hidden="true"
      >
        <path
          d="M4 6l4 4 4-4"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>

    {#if topicsOpen}
      <div
        role="menu"
        class="absolute left-1/2 -translate-x-1/2 top-[calc(100%+12px)] w-56 rounded-2xl bg-[#FFFFFF] border border-[#E7E5E4] shadow-[0_12px_32px_rgba(24,24,27,0.08)] p-2 z-40"
      >
        <a
          href="/topics"
          role="menuitem"
          class="flex items-center justify-between px-3.5 py-2 rounded-xl text-[14px] font-medium text-[#18181B] hover:bg-[#F5F5F4] transition-colors"
        >
          <span>All topics</span>
          <span class="text-[12px] text-[#68686E]">
            {Object.values(topicCounts).reduce((a, b) => a + b, 0)}
          </span>
        </a>
        <div class="my-1 border-t border-[#E7E5E4]"></div>
        {#each TOPICS as topic}
          <a
            href={`/topics/${topicToSlug(topic)}`}
            role="menuitem"
            class="flex items-center justify-between px-3.5 py-2 rounded-xl text-[14px] text-[#18181B] hover:bg-[#F5F5F4] transition-colors"
          >
            <span>{topic}</span>
            <span class="text-[12px] text-[#68686E] tabular-nums">{topicCounts[topic] ?? 0}</span>
          </a>
        {/each}
      </div>
    {/if}
  </div>

  <a
    href="/about"
    class={`relative py-1 transition-opacity hover:opacity-70 ${
      isAbout ? 'font-medium after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-[1.5px] after:bg-[#18181B]' : 'font-normal text-[#3F3F46]'
    }`}
  >
    About
  </a>
</nav>

<!-- Right action controls -->
<div class="flex items-center gap-1.5 sm:gap-3 justify-self-end">
  <button
    type="button"
    onclick={openSearch}
    aria-label="Search stories (Command+K)"
    title="Search stories (⌘K)"
    class="w-11 h-11 rounded-full text-[#18181B] hover:bg-[#F5F5F4] transition-colors inline-flex items-center justify-center cursor-pointer"
  >
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.75" />
      <path d="M20 20l-3.8-3.8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
    </svg>
  </button>

  <button
    type="button"
    onclick={openReadingList}
    aria-label={savedCount > 0 ? `Reading list (${savedCount} saved)` : 'Reading list'}
    class={`inline-flex items-center justify-center gap-2 rounded-full h-11 text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
      savedCount > 0
        ? 'bg-[#18181B] text-[#FDFDFC] px-3.5 sm:px-5 hover:opacity-88'
        : 'w-11 sm:w-auto sm:px-5 border border-[#E7E5E4] sm:border-transparent bg-[#FFFFFF] sm:bg-[#18181B] text-[#18181B] sm:text-[#FDFDFC] hover:border-[#18181B] sm:hover:opacity-88'
    }`}
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    </svg>
    <span class="hidden sm:inline">Reading list</span>
    {#if savedCount > 0}
      <span
        class="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#FDFDFC] text-[#18181B] text-[11px] font-semibold tabular-nums"
      >
        {savedCount}
      </span>
    {/if}
  </button>

  <button
    type="button"
    onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
    aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
    aria-expanded={mobileMenuOpen}
    class="md:hidden w-11 h-11 rounded-full text-[#18181B] hover:bg-[#F5F5F4] transition-colors inline-flex items-center justify-center cursor-pointer"
  >
    {#if mobileMenuOpen}
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    {:else}
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    {/if}
  </button>
</div>

<!-- Mobile navigation drawer -->
{#if mobileMenuOpen}
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Navigation menu"
    class="sarne-mobile-drawer md:hidden fixed inset-x-0 top-16 sm:top-[76px] bottom-0 z-50 bg-[#FDFDFC] border-t border-[#E7E5E4] overflow-y-auto overscroll-contain px-4 sm:px-6 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))]"
  >
    <div class="flex flex-col">
      <a
        href="/"
        onclick={() => (mobileMenuOpen = false)}
        class={`min-h-12 flex items-center py-3 text-[22px] font-serif border-b border-[#E7E5E4] text-[#18181B] ${isHome ? 'font-medium' : ''}`}
      >
        Home
      </a>
      <a
        href="/about"
        onclick={() => (mobileMenuOpen = false)}
        class={`min-h-12 flex items-center py-3 text-[22px] font-serif border-b border-[#E7E5E4] text-[#18181B] ${isAbout ? 'font-medium' : ''}`}
      >
        About
      </a>
    </div>

    <div class="mt-7">
      <p class="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#68686E] mb-2">
        Topics
      </p>
      <div class="flex flex-col">
        <a
          href="/topics"
          onclick={() => (mobileMenuOpen = false)}
          class="min-h-12 flex items-center justify-between py-2.5 text-[16px] text-[#18181B] border-b border-[#E7E5E4]/70"
        >
          <span>All topics</span>
          <span class="text-[13px] text-[#68686E] tabular-nums">
            {Object.values(topicCounts).reduce((a, b) => a + b, 0)}
          </span>
        </a>
        {#each TOPICS as topic}
          <a
            href={`/topics/${topicToSlug(topic)}`}
            onclick={() => (mobileMenuOpen = false)}
            class="min-h-12 flex items-center justify-between py-2.5 text-[16px] text-[#18181B] border-b border-[#E7E5E4]/70"
          >
            <span>{topic}</span>
            <span class="text-[13px] text-[#68686E] tabular-nums">{topicCounts[topic] ?? 0}</span>
          </a>
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  @media (max-height: 480px) and (orientation: landscape) {
    .sarne-mobile-drawer {
      top: 3.5rem;
    }
  }
</style>
