<script lang="ts">
  import { TOPICS, topicToSlug, type Topic } from '../config/site';
  import type { StorySummary } from '../lib/stories';
  import BookmarkButton from './BookmarkButton.svelte';

  interface Props {
    stories: StorySummary[];
  }

  let { stories }: Props = $props();

  let activeTopic = $state<'All' | Topic>('All');
  let visibleCount = $state(6);

  const filterOptions: Array<'All' | Topic> = ['All', ...TOPICS];

  const filtered = $derived(
    activeTopic === 'All' ? stories : stories.filter((s) => s.topic === activeTopic)
  );

  const shown = $derived(filtered.slice(0, visibleCount));
  const hasMore = $derived(visibleCount < filtered.length);

  // Asymmetric band breakdown for the default 'All' editorial layout
  const leadStory = $derived(shown[0]);
  const sideStories = $derived(shown.slice(1, 3));
  const wideStory = $derived(shown[3]);
  const pairStories = $derived(shown.slice(4, 6));
  const extraStories = $derived(shown.slice(6));

  function selectTopic(topic: 'All' | Topic, event?: MouseEvent) {
    activeTopic = topic;
    visibleCount = 6;
    const btn = event?.currentTarget;
    if (btn instanceof HTMLElement) {
      btn.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
    }
  }

  function loadMore() {
    visibleCount += 4;
  }
</script>

<section class="max-w-[1160px] mx-auto px-4 sm:px-8 mt-10 sm:mt-16" aria-label="Latest stories">
  <!-- Section Header & Filter Pills -->
  <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-5 pb-5 sm:pb-6 border-b border-[#E7E5E4]">
    <h2 class="shrink-0 font-serif text-[30px] min-[360px]:text-[34px] sm:text-[42px] font-normal leading-[1.08] tracking-[-0.025em] text-[#18181B]">
      Latest stories
    </h2>

    <div class="relative min-w-0">
      <div class="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1 lg:pb-0 pr-8 sm:pr-0 scroll-smooth" role="tablist" aria-label="Filter stories by topic">
        {#each filterOptions as option}
          {@const isActive = activeTopic === option}
          <button
            type="button"
            role="tab"
            aria-selected={isActive}
            onclick={(e) => selectTopic(option, e)}
            class={`shrink-0 rounded-full h-11 px-3.5 sm:px-4 text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isActive
                ? 'bg-[#18181B] text-[#FDFDFC]'
                : 'bg-[#FFFFFF] text-[#18181B] border border-[#E7E5E4] hover:border-[#18181B]'
            }`}
          >
            {option}
          </button>
        {/each}
      </div>
      <div
        class="pointer-events-none sm:hidden absolute inset-y-0 right-0 w-9 bg-gradient-to-l from-[#FDFDFC] to-transparent"
        aria-hidden="true"
      ></div>
    </div>
  </div>

  {#if shown.length === 0}
    <div class="py-20 text-center">
      <p class="font-serif text-[26px] text-[#18181B]">
        {activeTopic === 'All' ? 'No published stories yet' : `No stories in ${activeTopic} yet`}
      </p>
      {#if activeTopic !== 'All'}
        <button
          type="button"
          onclick={() => selectTopic('All')}
          class="mt-4 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] px-5 h-10 text-[14px] font-medium text-[#18181B] hover:border-[#18181B] transition-colors cursor-pointer"
        >
          Show all stories
        </button>
      {/if}
    </div>
  {:else if activeTopic === 'All' && shown.length >= 3}
    <!-- Band 1: Asymmetric 60/40 Split -->
    <div class="grid grid-cols-1 lg:grid-cols-[1.52fr_1fr] lg:divide-x lg:divide-[#E7E5E4] border-b border-[#E7E5E4]">
      {#if leadStory}
        <article class="group py-8 lg:pr-9 border-b lg:border-b-0 border-[#E7E5E4]">
          <a href={`/stories/${leadStory.slug}`} class="block rounded-xl overflow-hidden bg-[#F5F5F4] border border-[#E7E5E4] aspect-[16/10]">
            <img
              src={leadStory.coverImage}
              alt={leadStory.coverAlt}
              class="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
            />
          </a>

          <div class="mt-5 flex items-center justify-between gap-4">
            <a href={`/topics/${topicToSlug(leadStory.topic)}`} class="inline-flex items-center min-h-10 -my-2 text-[13px] font-semibold text-[#18181B] hover:opacity-65 transition-opacity">{leadStory.topic}</a>
            <BookmarkButton slug={leadStory.slug} title={leadStory.fullTitle} size={19} />
          </div>

          <h3 class="mt-2.5 font-serif text-[28px] min-[360px]:text-[32px] sm:text-[42px] font-normal leading-[1.08] tracking-[-0.025em] text-[#18181B]">
            <a href={`/stories/${leadStory.slug}`} class="hover:opacity-72 transition-opacity">
              {leadStory.fullTitle}
            </a>
          </h3>

          <p class="mt-3 text-[15px] leading-[1.62] text-[#52525B] line-clamp-2 max-w-[54ch]">
            {leadStory.excerpt}
          </p>

          <p class="mt-4 text-[14px] text-[#68686E]">
            {leadStory.formattedDate} · {leadStory.readTime}
          </p>
        </article>
      {/if}

      <div class="lg:pl-9 flex flex-col divide-y divide-[#E7E5E4]">
        {#each sideStories as story (story.slug)}
          <article class="group py-8 flex-1 flex flex-col justify-center">
            <div class="flex items-center justify-between gap-4 mb-3">
              <a href={`/topics/${topicToSlug(story.topic)}`} class="inline-flex items-center min-h-10 -my-2 text-[13px] font-semibold text-[#18181B] hover:opacity-65 transition-opacity">{story.topic}</a>
              <BookmarkButton slug={story.slug} title={story.fullTitle} size={18} />
            </div>

            <div class="grid grid-cols-[1fr_92px] min-[360px]:grid-cols-[1fr_108px] sm:grid-cols-[1fr_132px] gap-3.5 min-[360px]:gap-4 sm:gap-5 items-start">
              <div class="min-w-0">
                <h3 class="font-serif text-[22px] min-[360px]:text-[24px] sm:text-[28px] font-normal leading-[1.16] tracking-[-0.02em] text-[#18181B]">
                  <a href={`/stories/${story.slug}`} class="hover:opacity-72 transition-opacity">
                    {story.fullTitle}
                  </a>
                </h3>
                <p class="mt-3 text-[13px] sm:text-[14px] text-[#68686E]">
                  {story.formattedDate} · {story.readTime}
                </p>
              </div>

              <a
                href={`/stories/${story.slug}`}
                class="block rounded-lg overflow-hidden bg-[#F5F5F4] border border-[#E7E5E4] aspect-[4/3] shrink-0"
              >
                <img
                  src={story.coverImage}
                  alt={story.coverAlt}
                  class="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  loading="lazy"
                />
              </a>
            </div>
          </article>
        {/each}
      </div>
    </div>

    <!-- Band 2: Full-width Horizontal Feature -->
    {#if wideStory}
      <article class="group py-9 sm:py-11 border-b border-[#E7E5E4] grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-7 lg:gap-12 items-center">
        <div class="order-2 lg:order-1">
          <div class="flex items-center justify-between gap-4">
            <a href={`/topics/${topicToSlug(wideStory.topic)}`} class="inline-flex items-center min-h-10 -my-2 text-[13px] font-semibold text-[#18181B] hover:opacity-65 transition-opacity">{wideStory.topic}</a>
            <BookmarkButton slug={wideStory.slug} title={wideStory.fullTitle} size={19} />
          </div>

          <h3 class="mt-3 font-serif text-[28px] min-[360px]:text-[32px] sm:text-[44px] font-normal leading-[1.06] tracking-[-0.025em] text-[#18181B]">
            <a href={`/stories/${wideStory.slug}`} class="hover:opacity-72 transition-opacity">
              {wideStory.fullTitle}
            </a>
          </h3>

          <p class="mt-5 text-[16px] leading-[1.68] text-[#52525B] max-w-[52ch]">
            {wideStory.excerpt}
          </p>

          <p class="mt-6 text-[14px] text-[#68686E]">
            {wideStory.formattedDate} · {wideStory.readTime}
          </p>
        </div>

        <a
          href={`/stories/${wideStory.slug}`}
          class="order-1 lg:order-2 block rounded-xl overflow-hidden bg-[#F5F5F4] border border-[#E7E5E4] aspect-[16/10]"
        >
          <img
            src={wideStory.coverImage}
            alt={wideStory.coverAlt}
            class="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
            loading="lazy"
          />
        </a>
      </article>
    {/if}

    <!-- Band 3: 50/50 Balanced Split -->
    {#if pairStories.length > 0}
      <div class="grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-[#E7E5E4] border-b border-[#E7E5E4]">
        {#each pairStories as story, idx (story.slug)}
          <article
            class={`group py-9 sm:py-10 ${
              idx === 0 && pairStories.length > 1
                ? 'md:pr-8 border-b md:border-b-0 border-[#E7E5E4]'
                : idx === 0
                  ? 'md:pr-8'
                  : 'md:pl-8'
            }`}
          >
            <a href={`/stories/${story.slug}`} class="block rounded-xl overflow-hidden bg-[#F5F5F4] border border-[#E7E5E4] aspect-[16/10]">
              <img
                src={story.coverImage}
                alt={story.coverAlt}
                class="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                loading="lazy"
              />
            </a>

            <div class="mt-5 flex items-center justify-between gap-4">
              <a href={`/topics/${topicToSlug(story.topic)}`} class="inline-flex items-center min-h-10 -my-2 text-[13px] font-semibold text-[#18181B] hover:opacity-65 transition-opacity">{story.topic}</a>
              <BookmarkButton slug={story.slug} title={story.fullTitle} size={19} />
            </div>

            <h3 class="mt-2.5 font-serif text-[28px] min-[360px]:text-[32px] sm:text-[38px] font-normal leading-[1.1] tracking-[-0.025em] text-[#18181B]">
              <a href={`/stories/${story.slug}`} class="hover:opacity-72 transition-opacity">
                {story.fullTitle}
              </a>
            </h3>

            <p class="mt-4 text-[14px] text-[#68686E]">
              {story.formattedDate} · {story.readTime}
            </p>
          </article>
        {/each}
      </div>
    {/if}

    <!-- Extra stories revealed by Load more -->
    {#if extraStories.length > 0}
      <div class="grid grid-cols-1 md:grid-cols-2 border-b border-[#E7E5E4]">
        {#each extraStories as story, idx (story.slug)}
          <article
            class={`group py-9 border-b border-[#E7E5E4] last:border-b-0 ${
              idx % 2 === 0 ? 'md:pr-8 md:border-r md:border-r-[#E7E5E4]' : 'md:pl-8'
            } ${
              idx >= extraStories.length - (extraStories.length % 2 === 0 ? 2 : 1)
                ? 'md:border-b-0'
                : ''
            }`}
          >
            <a href={`/stories/${story.slug}`} class="block rounded-xl overflow-hidden bg-[#F5F5F4] border border-[#E7E5E4] aspect-[16/10]">
              <img
                src={story.coverImage}
                alt={story.coverAlt}
                class="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                loading="lazy"
              />
            </a>

            <div class="mt-5 flex items-center justify-between gap-4">
              <a href={`/topics/${topicToSlug(story.topic)}`} class="inline-flex items-center min-h-10 -my-2 text-[13px] font-semibold text-[#18181B] hover:opacity-65 transition-opacity">{story.topic}</a>
              <BookmarkButton slug={story.slug} title={story.fullTitle} size={19} />
            </div>

            <h3 class="mt-2.5 font-serif text-[26px] min-[360px]:text-[30px] sm:text-[34px] font-normal leading-[1.12] tracking-[-0.02em] text-[#18181B]">
              <a href={`/stories/${story.slug}`} class="hover:opacity-72 transition-opacity">
                {story.fullTitle}
              </a>
            </h3>

            <p class="mt-3 text-[14px] text-[#68686E]">
              {story.formattedDate} · {story.readTime}
            </p>
          </article>
        {/each}
      </div>
    {/if}
  {:else}
    <!-- Filtered topic view: adapts cleanly to 1, 2, or more stories -->
    <div
      class={`grid grid-cols-1 border-b border-[#E7E5E4] ${
        shown.length > 1 ? 'md:grid-cols-2' : ''
      }`}
    >
      {#each shown as story, idx (story.slug)}
        <article
          class={`group py-9 border-b border-[#E7E5E4] last:border-b-0 ${
            shown.length > 1
              ? idx % 2 === 0
                ? 'md:pr-8 md:border-r md:border-r-[#E7E5E4]'
                : 'md:pl-8'
              : 'max-w-[760px]'
          } ${
            shown.length > 1 &&
            idx >= shown.length - (shown.length % 2 === 0 ? 2 : 1)
              ? 'md:border-b-0'
              : ''
          }`}
        >
          <a href={`/stories/${story.slug}`} class="block rounded-xl overflow-hidden bg-[#F5F5F4] border border-[#E7E5E4] aspect-[16/10]">
            <img
              src={story.coverImage}
              alt={story.coverAlt}
              class="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
            />
          </a>

          <div class="mt-5 flex items-center justify-between gap-4">
            <a href={`/topics/${topicToSlug(story.topic)}`} class="inline-flex items-center min-h-10 -my-2 text-[13px] font-semibold text-[#18181B] hover:opacity-65 transition-opacity">{story.topic}</a>
            <BookmarkButton slug={story.slug} title={story.fullTitle} size={19} />
          </div>

          <h3 class="mt-2.5 font-serif text-[28px] min-[360px]:text-[32px] sm:text-[38px] font-normal leading-[1.1] tracking-[-0.025em] text-[#18181B]">
            <a href={`/stories/${story.slug}`} class="hover:opacity-72 transition-opacity">
              {story.fullTitle}
            </a>
          </h3>

          <p class="mt-3 text-[15px] leading-[1.65] text-[#52525B] max-w-[54ch]">
            {story.excerpt}
          </p>

          <p class="mt-4 text-[14px] text-[#68686E]">
            {story.formattedDate} · {story.readTime}
          </p>
        </article>
      {/each}
    </div>
  {/if}

  {#if hasMore}
    <div class="mt-12 sm:mt-14 flex justify-center">
      <button
        type="button"
        onclick={loadMore}
        class="inline-flex items-center justify-center gap-2 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] w-full sm:w-auto px-7 h-12 text-[14px] font-medium text-[#18181B] hover:border-[#18181B] transition-colors cursor-pointer"
      >
        <span>{`Load ${filtered.length - shown.length} more ${filtered.length - shown.length === 1 ? 'story' : 'stories'}`}</span>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 3v10M8 13l-4-4M8 13l4-4"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
    </div>
  {/if}
</section>
