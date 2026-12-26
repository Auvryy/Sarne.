<script lang="ts">
  import {
    isSavedSlug,
    READING_LIST_EVENT,
    toggleSavedSlug,
  } from '../lib/readingList.svelte';

  interface Props {
    slug: string;
    title?: string;
    variant?: 'ghost' | 'circle' | 'floating';
    size?: number;
  }

  let {
    slug,
    title = 'story',
    variant = 'ghost',
    size = 18,
  }: Props = $props();

  let saved = $state(false);

  $effect(() => {
    saved = isSavedSlug(slug);
    const sync = (event: Event) => {
      const detail = (event as CustomEvent<string[]>).detail;
      if (Array.isArray(detail)) {
        saved = detail.includes(slug);
      } else {
        saved = isSavedSlug(slug);
      }
    };
    window.addEventListener(READING_LIST_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(READING_LIST_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  });

  function handleClick(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    saved = toggleSavedSlug(slug);
  }

  const classes = $derived(
    variant === 'circle'
      ? 'w-11 h-11 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[#18181B] hover:border-[#18181B] transition-colors inline-flex items-center justify-center cursor-pointer shadow-[0_1px_2px_rgba(24,24,27,0.04)]'
      : variant === 'floating'
        ? 'w-9 h-9 rounded-full bg-[#FFFFFF]/95 backdrop-blur-xs text-[#18181B] hover:bg-[#FFFFFF] border border-[#E7E5E4]/80 transition-all inline-flex items-center justify-center cursor-pointer shadow-sm'
        : 'p-1.5 -m-1.5 rounded-md text-[#18181B] hover:opacity-65 transition-opacity inline-flex items-center justify-center cursor-pointer'
  );
</script>

<button
  type="button"
  onclick={handleClick}
  class={classes}
  aria-pressed={saved}
  aria-label={saved ? `Remove ${title} from reading list` : `Save ${title} to reading list`}
  title={saved ? 'Remove from reading list' : 'Save to reading list'}
>
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={saved ? 'currentColor' : 'none'}
    stroke="currentColor"
    stroke-width="1.65"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
  </svg>
</button>
