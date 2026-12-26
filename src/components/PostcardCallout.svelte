<script lang="ts">
  import type { StorySummary } from '../lib/stories';
  import { openPostcard } from '../lib/readingList.svelte';

  interface Props {
    story: StorySummary;
    label?: string;
  }

  let { story, label = 'Open postcard from this story' }: Props = $props();
</script>

<div class="my-10 rounded-2xl bg-[#FCF8F0] border border-[#E7E5E4] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 not-prose">
  <div>
    <p class="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#68686E]">
      Sarne Postcard · {story.postcard.location}
    </p>
    <p class="font-serif italic text-[20px] leading-snug text-[#1E2E42] mt-1">
      {label}
    </p>
  </div>

  <button
    type="button"
    onclick={() => openPostcard(story)}
    class="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#18181B] text-[#FDFDFC] px-5 h-10 font-sans text-[13px] font-medium hover:opacity-88 transition-opacity cursor-pointer w-fit"
  >
    <span>View &amp; download</span>
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </button>
</div>
