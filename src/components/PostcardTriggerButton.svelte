<script lang="ts">
  import type { StorySummary } from '../lib/stories';
  import { openPostcard } from '../lib/readingList.svelte';

  interface Props {
    story: StorySummary;
    label?: string;
  }

  let { story, label = 'Open a sample postcard' }: Props = $props();
</script>

<button
  type="button"
  onclick={() => openPostcard(story)}
  class="inline-flex items-center gap-2 rounded-full bg-[#18181B] text-[#FDFDFC] px-6 h-11 text-[14px] font-medium hover:opacity-88 transition-opacity cursor-pointer"
>
  <span>{label}</span>
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</button>
