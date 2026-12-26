<script lang="ts">
  import type { StorySummary } from '../lib/stories';
  import { buildPostmarkSvg, buildStampSvg, svgToDataUrl } from '../lib/stamps';
  import { exportPostcardPng } from '../lib/postcardCanvas';

  interface Props {
    story: StorySummary;
    onclose: () => void;
  }

  let { story, onclose }: Props = $props();

  let flipped = $state(false);
  let downloading = $state(false);
  let downloaded = $state(false);

  const stampUrl = $derived(
    svgToDataUrl(buildStampSvg(story.postcard.stampLabel, story.postcard.stampPalette))
  );
  const postmarkUrl = $derived(svgToDataUrl(buildPostmarkSvg(story.postcard.location)));

  const spokes = Array.from({ length: 10 }, (_, i) => i * 36);

  async function handleDownload() {
    if (downloading) return;
    downloading = true;
    downloaded = false;
    try {
      await exportPostcardPng(story, flipped ? 'photo' : 'message');
      downloaded = true;
      window.setTimeout(() => (downloaded = false), 2200);
    } catch (err) {
      console.error('Failed to export postcard PNG:', err);
    } finally {
      downloading = false;
    }
  }

  $effect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onclose();
      if (event.key === ' ' || event.key.toLowerCase() === 'f') {
        if (document.activeElement?.tagName !== 'BUTTON') {
          event.preventDefault();
          flipped = !flipped;
        }
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  });
</script>

<div
  class="fixed inset-0 z-50 bg-[#232629]/88 backdrop-blur-md flex flex-col justify-between px-4 sm:px-8 py-4 sm:py-6 overflow-y-auto"
  role="dialog"
  aria-modal="true"
  aria-label={`Sarne postcard from ${story.postcard.location}`}
>
  <!-- Top modal bar -->
  <div class="w-full max-w-[1160px] mx-auto flex items-center justify-between gap-4 shrink-0">
    <div class="inline-flex items-center gap-2.5 text-[#FDFDFC]">
      <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <g transform="translate(16 16)">
          {#each spokes as angle}
            <rect
              x="-1.8"
              y="-14.2"
              width="3.6"
              height="10.2"
              rx="1.8"
              fill="currentColor"
              transform={`rotate(${angle})`}
            />
          {/each}
        </g>
      </svg>
      <span class="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#FDFDFC]/90">
        Sarne Postcards
      </span>
    </div>

    <button
      type="button"
      onclick={onclose}
      aria-label="Close postcard"
      class="w-11 h-11 rounded-full border border-[#FDFDFC]/35 text-[#FDFDFC] hover:bg-[#FDFDFC]/12 transition-colors inline-flex items-center justify-center cursor-pointer"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" />
      </svg>
    </button>
  </div>

  <!-- Center 3D Flippable Postcard -->
  <div class="flex-1 flex items-center justify-center py-6 sm:py-8">
    <div class="w-full max-w-[820px] postcard-scene">
      <div class={`postcard-card ${flipped ? 'is-flipped' : ''}`}>
        <!-- Back (Message) Side -->
        <div class="postcard-face airmail-frame shadow-[0_32px_80px_rgba(0,0,0,0.45)] rounded-[2px]">
          <div class="bg-[#FCF8F0] min-h-[380px] sm:min-h-[470px] grid grid-cols-1 md:grid-cols-[1.22fr_1fr] border border-[#18181B]/6">
            <!-- Left message column -->
            <div class="p-6 sm:p-10 md:pr-9 flex flex-col justify-between md:border-r md:border-[#DDD6C9] border-b border-[#DDD6C9] md:border-b-0">
              <div>
                <div class="inline-flex items-center gap-2.5 text-[#1E2E42] mb-6 sm:mb-8">
                  <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                    <g transform="translate(16 16)">
                      {#each spokes as angle}
                        <rect
                          x="-1.8"
                          y="-14.2"
                          width="3.6"
                          height="10.2"
                          rx="1.8"
                          fill="currentColor"
                          transform={`rotate(${angle})`}
                        />
                      {/each}
                    </g>
                  </svg>
                  <span class="font-sans text-[26px] font-semibold tracking-[-0.03em]">Sarne</span>
                </div>

                <p class="font-serif italic text-[22px] sm:text-[26px] leading-[1.45] text-[#1E2E42]">
                  {story.postcard.greeting}
                </p>

                <p class="font-serif italic text-[22px] sm:text-[26px] leading-[1.52] text-[#1E2E42] mt-4">
                  {story.postcard.note}
                </p>
              </div>

              <p class="font-serif italic text-[24px] sm:text-[28px] text-[#1E2E42] text-right mt-8">
                {story.postcard.signature}
              </p>
            </div>

            <!-- Right stamp & address column -->
            <div class="p-6 sm:p-10 flex flex-col justify-between gap-8">
              <div class="relative flex justify-end pt-2 pr-1">
                <img
                  src={postmarkUrl}
                  alt=""
                  aria-hidden="true"
                  class="pointer-events-none select-none w-36 sm:w-44 absolute right-14 sm:right-16 top-7 -rotate-6 opacity-85"
                />
                <img
                  src={stampUrl}
                  alt={`${story.postcard.stampLabel} stamp`}
                  class="relative w-[96px] sm:w-[116px] rotate-[7deg] drop-shadow-[0_10px_20px_rgba(24,24,27,0.18)]"
                />
              </div>

              <div class="mt-auto">
                <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#52525B] mb-2">
                  Posted from
                </p>
                <p class="font-serif italic text-[24px] sm:text-[28px] text-[#1E2E42] pb-2 border-b border-[#CFC7B8]">
                  {story.postcard.location}
                </p>
                <p class="text-[15px] text-[#3F3F46] pt-3 pb-2 border-b border-[#CFC7B8]">
                  {story.formattedDate}
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Front (Photo) Side -->
        <div class="postcard-face postcard-back absolute inset-0 bg-[#FCF8F0] p-3.5 sm:p-5 shadow-[0_32px_80px_rgba(0,0,0,0.45)] rounded-[2px] flex flex-col">
          <div class="flex-1 min-h-0 overflow-hidden bg-[#E7E5E4]">
            <img
              src={story.coverImage}
              alt={story.coverAlt}
              class="w-full h-full object-cover"
            />
          </div>
          <div class="pt-3 sm:pt-4 flex items-baseline justify-between gap-4">
            <p class="font-serif italic text-[18px] sm:text-[21px] text-[#18181B] truncate">
              {story.fullTitle}
            </p>
            <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#68686E] shrink-0">
              {story.postcard.location}
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Bottom action bar -->
  <div class="w-full max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-3 shrink-0">
    <div class="flex items-center gap-2.5">
      <button
        type="button"
        onclick={() => (flipped = !flipped)}
        class="inline-flex items-center gap-2 rounded-full border border-[#FDFDFC]/40 text-[#FDFDFC] px-5 h-11 text-[14px] font-medium hover:bg-[#FDFDFC]/12 transition-colors cursor-pointer"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
          <path d="M12 3v18M5 8l4 4-4 4M19 8l-4 4 4 4" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span>{flipped ? 'Show note' : 'Flip'}</span>
      </button>

      <button
        type="button"
        onclick={handleDownload}
        disabled={downloading}
        class="inline-flex items-center gap-2 rounded-full border border-[#FDFDFC]/40 text-[#FDFDFC] px-5 h-11 text-[14px] font-medium hover:bg-[#FDFDFC]/12 transition-colors cursor-pointer disabled:opacity-60"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
          <path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span>
          {#if downloaded}
            Saved PNG
          {:else if downloading}
            Saving...
          {:else}
            Download
          {/if}
        </span>
      </button>
    </div>

    <button
      type="button"
      onclick={onclose}
      class="inline-flex items-center justify-center rounded-full bg-[#FFFFFF] text-[#18181B] px-6 h-11 text-[14px] font-medium hover:bg-[#F5F5F4] transition-colors cursor-pointer"
    >
      Back to story
    </button>
  </div>
</div>
