<script lang="ts">
  import type { StorySummary } from '../lib/stories';
  import { openPostcard } from '../lib/readingList.svelte';
  import { buildPostmarkSvg, buildStampSvg, svgToDataUrl } from '../lib/stamps';

  interface Props {
    story: StorySummary;
    size?: 'hero' | 'article';
  }

  let { story, size = 'hero' }: Props = $props();

  const stampUrl = $derived(
    svgToDataUrl(buildStampSvg(story.postcard.stampLabel, story.postcard.stampPalette))
  );
  const postmarkUrl = $derived(svgToDataUrl(buildPostmarkSvg(story.postcard.location)));

  function handleOpen(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    openPostcard(story);
  }
</script>

<button
  type="button"
  onclick={handleOpen}
  aria-label={`Open postcard from ${story.postcard.location}`}
  class={`group absolute z-20 cursor-pointer focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 ${
    size === 'hero'
      ? 'top-5 right-5 sm:top-7 sm:right-7 focus-visible:outline-[#FDFDFC]'
      : 'top-4 right-4 sm:top-6 sm:right-6 focus-visible:outline-[#18181B]'
  }`}
>
  <span class="relative block">
    <!-- Wavy cancellation postmark overlapping stamp -->
    <img
      src={postmarkUrl}
      alt=""
      aria-hidden="true"
      class={`pointer-events-none select-none absolute -rotate-6 opacity-90 transition-transform duration-300 group-hover:-rotate-3 ${
        size === 'hero'
          ? 'w-28 sm:w-40 -left-16 sm:-left-24 top-4 sm:top-5'
          : 'w-28 sm:w-36 -left-16 sm:-left-22 top-3 sm:top-4'
      }`}
    />

    <!-- Tilted perforated postage stamp -->
    <img
      src={stampUrl}
      alt={`${story.postcard.stampLabel} postage stamp`}
      class={`relative block rotate-[7deg] drop-shadow-[0_8px_18px_rgba(24,24,27,0.28)] transition-transform duration-300 ease-out group-hover:rotate-[3deg] group-hover:scale-[1.04] ${
        size === 'hero' ? 'w-[76px] sm:w-[98px]' : 'w-[74px] sm:w-[96px]'
      }`}
    />

    <!-- Circular + badge -->
    <span
      class="absolute -bottom-3 -right-2.5 sm:-bottom-3 sm:-right-3 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#FFFFFF] text-[#18181B] shadow-[0_3px_10px_rgba(24,24,27,0.22)] inline-flex items-center justify-center transition-transform duration-200 group-hover:scale-110"
      aria-hidden="true"
    >
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
        <path d="M8 3.2v9.6M3.2 8h9.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    </span>

    <!-- Dark pill tooltip on hover / focus -->
    <span
      class="pointer-events-none absolute right-0 top-[calc(100%+12px)] whitespace-nowrap rounded-full bg-[#18181B] text-[#FDFDFC] px-3.5 py-1.5 text-[12px] font-medium shadow-[0_6px_18px_rgba(24,24,27,0.28)] opacity-0 translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0"
    >
      Open postcard
    </span>
  </span>
</button>
