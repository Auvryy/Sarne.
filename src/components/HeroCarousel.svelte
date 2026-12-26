<script lang="ts">
  import { topicToSlug } from '../config/site';
  import type { StorySummary } from '../lib/stories';
  import BrandMark from './BrandMark.svelte';
  import StampBadge from './StampBadge.svelte';

  interface Props {
    stories: StorySummary[];
  }

  let { stories }: Props = $props();

  let activeIndex = $state(0);
  const count = $derived(stories.length);
  const current = $derived(stories[activeIndex] ?? stories[0]);

  function prev() {
    if (count <= 1) return;
    activeIndex = (activeIndex - 1 + count) % count;
  }

  function next() {
    if (count <= 1) return;
    activeIndex = (activeIndex + 1) % count;
  }

  function pad(num: number): string {
    return String(num).padStart(2, '0');
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft') prev();
    if (event.key === 'ArrowRight') next();
  }
</script>

{#if current}
  <section
    aria-label="Featured stories"
    class="max-w-[1160px] mx-auto px-5 sm:px-8 pt-2 sm:pt-3"
    onkeydown={handleKeyDown}
    tabindex="-1"
  >
    <div class="relative rounded-[18px] overflow-hidden bg-[#27272A] min-h-[460px] sm:min-h-[540px] md:min-h-[570px] flex flex-col justify-between">
      <!-- Background photos cross-faded -->
      {#each stories as story, idx (story.slug)}
        <img
          src={story.coverImage}
          alt={story.coverAlt}
          loading={idx === 0 ? 'eager' : 'lazy'}
          class={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-out ${
            idx === activeIndex ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />
      {/each}

      <!-- Editorial scrim for crisp white typography over both bright and dark screenshots -->
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#18181B]/88 via-[#18181B]/58 to-[#18181B]/12"
        aria-hidden="true"
      ></div>
      <div
        class="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#18181B]/80 via-[#18181B]/32 to-transparent"
        aria-hidden="true"
      ></div>

      <!-- Interactive Postage Stamp (top-right) -->
      <StampBadge story={current} size="hero" />

      <!-- Spacer -->
      <div class="relative z-10 flex-1 flex flex-col justify-end px-6 sm:px-11 md:px-12 pb-6 sm:pb-10 pt-36">
        <div class="max-w-[680px]">
          <div class="inline-flex items-center gap-2.5 text-[#FDFDFC]/95 mb-4 sm:mb-5">
            <BrandMark size={20} />
            <span class="text-[12px] font-semibold uppercase tracking-[0.14em]">
              Featured story
            </span>
          </div>

          <h1 class="font-serif text-[42px] sm:text-[62px] md:text-[74px] font-normal leading-[0.98] tracking-[-0.03em] text-[#FDFDFC]">
            <a href={`/stories/${current.slug}`} class="hover:opacity-92 transition-opacity">
              {current.title}
              {#if current.titleItalic}
                <span class="block italic">{current.titleItalic}</span>
              {/if}
            </a>
          </h1>

          <p class="mt-5 sm:mt-6 text-[14px] sm:text-[15px] text-[#FDFDFC]/92 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <a
              href={`/topics/${topicToSlug(current.topic)}`}
              class="font-semibold hover:underline underline-offset-4"
            >
              {current.topic}
            </a>
            <span aria-hidden="true" class="opacity-65">·</span>
            <span>{current.formattedDate}</span>
            <span aria-hidden="true" class="opacity-65">·</span>
            <span>{current.readTime}</span>
          </p>
        </div>
      </div>

      <!-- Bottom controls bar -->
      <div class="relative z-10 px-6 sm:px-11 md:px-12 pb-6 sm:pb-10 flex flex-wrap items-center justify-between gap-4">
        <a
          href={`/stories/${current.slug}`}
          class="inline-flex items-center gap-3 rounded-full bg-[#FFFFFF] text-[#18181B] px-6 sm:px-7 h-12 sm:h-[52px] text-[15px] font-medium hover:bg-[#F5F5F4] transition-colors shadow-sm"
        >
          <span>Read story</span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </a>

        {#if count > 1}
          <div class="flex items-center gap-3 sm:gap-4 text-[#FDFDFC]">
            <div class="flex items-center gap-2.5 sm:gap-3 text-[13px] font-medium tabular-nums">
              <span>{pad(activeIndex + 1)}</span>
              <div class="flex items-center gap-1" role="tablist" aria-label="Choose featured slide">
                {#each stories as s, idx (s.slug)}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={idx === activeIndex}
                    aria-label={`Show slide ${idx + 1}: ${s.fullTitle}`}
                    onclick={() => (activeIndex = idx)}
                    class="py-2 cursor-pointer group"
                  >
                    <span
                      class={`block h-[2px] rounded-full transition-all duration-300 ${
                        idx === activeIndex
                          ? 'w-7 sm:w-9 bg-[#FDFDFC]'
                          : 'w-4 sm:w-5 bg-[#FDFDFC]/35 group-hover:bg-[#FDFDFC]/65'
                      }`}
                    ></span>
                  </button>
                {/each}
              </div>
              <span class="opacity-75">{pad(count)}</span>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                onclick={prev}
                aria-label="Previous featured story"
                class="w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-[#FDFDFC]/50 text-[#FDFDFC] hover:bg-[#FDFDFC]/16 transition-colors inline-flex items-center justify-center cursor-pointer"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M12.5 8H3.5M3.5 8L7.5 4M3.5 8L7.5 12"
                    stroke="currentColor"
                    stroke-width="1.4"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                onclick={next}
                aria-label="Next featured story"
                class="w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-[#FDFDFC]/50 text-[#FDFDFC] hover:bg-[#FDFDFC]/16 transition-colors inline-flex items-center justify-center cursor-pointer"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M3.5 8H12.5M12.5 8L8.5 4M12.5 8L8.5 12"
                    stroke="currentColor"
                    stroke-width="1.4"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        {/if}
      </div>
    </div>
  </section>
{/if}
