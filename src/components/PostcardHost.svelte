<script lang="ts">
  import type { StorySummary } from '../lib/stories';
  import { OPEN_POSTCARD_EVENT } from '../lib/readingList.svelte';
  import PostcardModal from './PostcardModal.svelte';

  let activeStory = $state<StorySummary | null>(null);

  $effect(() => {
    const handleOpen = (event: Event) => {
      const detail = (event as CustomEvent<StorySummary>).detail;
      if (detail) activeStory = detail;
    };
    window.addEventListener(OPEN_POSTCARD_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_POSTCARD_EVENT, handleOpen);
  });
</script>

{#if activeStory}
  {#key activeStory.slug}
    <PostcardModal story={activeStory} onclose={() => (activeStory = null)} />
  {/key}
{/if}
