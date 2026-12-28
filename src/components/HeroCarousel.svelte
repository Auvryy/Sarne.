<script lang="ts">
  import { topicToSlug } from '../config/site';
  import type { StorySummary } from '../lib/stories';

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

  let touchStartX: number | null = null;
  let touchStartY: number | null = null;

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft') prev();
    if (event.key === 'ArrowRight') next();
  }

  function handleTouchStart(event: TouchEvent) {
    if (count <= 1 || event.touches.length !== 1) return;
    touchStartX = event.touches[0].clientX;
    touchStartY = event.touches[0].clientY;
  }

  function handleTouchEnd(event: TouchEvent) {
    if (count <= 1 || touchStartX === null || touchStartY === null) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    touchStartX = null;
    touchStartY = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0) next();
      else prev();
    }
  }
</script>

{#if current}
  <section
    aria-label="Featured stories"
    class="max-w-[1160px] mx-auto px-4 sm:px-8 pt-2 sm:pt-3"
    onkeydown={handleKeyDown}
    tabindex="-1"
  >
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      ontouchstart={handleTouchStart}
      ontouchend={handleTouchEnd}
      class="hero-card relative rounded-[18px] overflow-hidden bg-[#27272A] min-h-[370px] min-[360px]:min-h-[395px] sm:min-h-[480px] md:min-h-[540px] flex flex-col justify-between touch-pan-y"
    >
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

      <!-- Masked blur + editorial scrim for crisp white typography over busy or text-heavy covers -->
      <div class="hero-text-blur pointer-events-none absolute inset-0" aria-hidden="true"></div>
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#18181B]/95 via-[#18181B]/84 to-[#18181B]/30"
        aria-hidden="true"
      ></div>
      <div
        class="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#18181B]/92 via-[#18181B]/56 to-transparent"
        aria-hidden="true"
      ></div>

      <!-- Spacer -->
      <div class="hero-content relative z-10 flex-1 flex flex-col justify-end px-5 sm:px-11 md:px-12 pb-5 sm:pb-9 pt-14 min-[360px]:pt-16 sm:pt-24 md:pt-32">
        <div class="max-w-[680px]">
          <p class="text-[11px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#FDFDFC]/90 mb-3 sm:mb-4">
            Featured story
          </p>

          <h1 class="hero-title font-serif text-[34px] min-[360px]:text-[40px] sm:text-[58px] md:text-[72px] font-normal leading-[1.0] tracking-[-0.03em] text-[#FDFDFC]">
            <a href={`/stories/${current.slug}`} class="hover:opacity-92 transition-opacity">
              {current.title}
              {#if current.titleItalic}
                <span class="block italic">{current.titleItalic}</span>
              {/if}
            </a>
          </h1>

          <p class="hero-meta mt-4 sm:mt-5 text-[12.5px] min-[360px]:text-[14px] sm:text-[15px] text-[#FDFDFC]/92 flex flex-wrap items-center gap-x-1.5 sm:gap-x-2 gap-y-1">
            <a
              href={`/topics/${topicToSlug(current.topic)}`}
              class="font-semibold hover:underline underline-offset-4"
            >
              {current.topic}
            </a>
            <span aria-hidden="true" class="opacity-70">·</span>
            <span class="inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap">
              <span>{current.formattedDate}</span>
              <span aria-hidden="true" class="opacity-70">·</span>
              <span>{current.readTime}</span>
            </span>
          </p>
        </div>
      </div>

      <!-- Bottom controls bar -->
      <div class="hero-controls relative z-10 px-5 sm:px-11 md:px-12 pb-5 sm:pb-9 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <a
          href={`/stories/${current.slug}`}
          class="inline-flex items-center justify-center gap-2.5 rounded-full bg-[#FFFFFF] text-[#18181B] w-fit px-6 sm:px-7 h-11 sm:h-[50px] text-[15px] font-medium hover:bg-[#F5F5F4] transition-colors shadow-sm"
        >
          <span>Read story</span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M3.5 8H12.5M12.5 8L8.5 4M12.5 8L8.5 12"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </a>

        {#if count > 1}
          <div class="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-3 sm:gap-4 text-[#FDFDFC]">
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
                    class="min-h-10 px-0.5 flex items-center cursor-pointer group"
                  >
                    <span
                      class={`block h-[2px] rounded-full transition-all duration-300 ${
                        idx === activeIndex
                          ? 'w-7 sm:w-9 bg-[#FDFDFC]'
                          : 'w-4 sm:w-5 bg-[#FDFDFC]/45 group-hover:bg-[#FDFDFC]/75'
                      }`}
                    ></span>
                  </button>
                {/each}
              </div>
              <span class="opacity-85">{pad(count)}</span>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                onclick={prev}
                aria-label="Previous featured story"
                class="w-11 h-11 rounded-full bg-[#18181B]/45 border border-[#FDFDFC]/65 text-[#FDFDFC] hover:bg-[#FDFDFC]/20 transition-colors inline-flex items-center justify-center cursor-pointer"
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
                class="w-11 h-11 rounded-full bg-[#18181B]/45 border border-[#FDFDFC]/65 text-[#FDFDFC] hover:bg-[#FDFDFC]/20 transition-colors inline-flex items-center justify-center cursor-pointer"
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

<style>
  .hero-text-blur {
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    mask-image: linear-gradient(to right, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.9) 46%, rgba(0, 0, 0, 0) 78%);
    -webkit-mask-image: linear-gradient(to right, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.9) 46%, rgba(0, 0, 0, 0) 78%);
  }
  @media (max-width: 639px) {
    .hero-text-blur {
      mask-image: linear-gradient(to top, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.92) 64%, rgba(0, 0, 0, 0) 96%);
      -webkit-mask-image: linear-gradient(to top, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.92) 64%, rgba(0, 0, 0, 0) 96%);
    }
  }
  @media (max-height: 480px) and (orientation: landscape) {
    .hero-card {
      min-height: 256px;
    }
    .hero-content {
      padding-top: 1.5rem;
      padding-bottom: 1rem;
    }
    .hero-title {
      font-size: 30px;
      line-height: 1.05;
    }
    .hero-meta {
      margin-top: 0.75rem;
    }
    .hero-controls {
      padding-bottom: 1.25rem;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }
</style>
