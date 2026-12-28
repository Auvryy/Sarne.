<script lang="ts">
  import BookmarkButton from './BookmarkButton.svelte';

  interface Props {
    slug: string;
    title: string;
  }

  let { slug, title }: Props = $props();

  let progress = $state(0);
  let copied = $state(false);
  let copyTimer: number | undefined;

  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = $derived(circumference - (progress / 100) * circumference);

  $effect(() => {
    const update = () => {
      const article = document.getElementById('story-body');
      if (!article) return;
      const rect = article.getBoundingClientRect();
      const viewportH = window.innerHeight;
      const start = window.scrollY + rect.top - viewportH * 0.28;
      const end = window.scrollY + rect.bottom - viewportH * 0.72;
      const total = Math.max(end - start, 1);
      const raw = (window.scrollY - start) / total;
      progress = Math.round(Math.min(1, Math.max(0, raw)) * 100);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      if (copyTimer !== undefined) {
        window.clearTimeout(copyTimer);
        copyTimer = undefined;
      }
    };
  });

  async function copyLink() {
    const url = window.location.href;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok) {
      try {
        const input = document.createElement('input');
        input.value = url;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        ok = document.execCommand('copy');
        input.remove();
      } catch {
        ok = false;
      }
    }

    if (ok) {
      copied = true;
      if (copyTimer !== undefined) window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copied = false;
        copyTimer = undefined;
      }, 2000);
    }
  }
</script>

<!-- Desktop sticky left rail -->
<aside
  aria-label="Article tools"
  class="hidden xl:flex flex-col items-center gap-3 fixed left-[max(1.25rem,calc(50%-620px))] top-[210px] z-20"
>
  <!-- Circular reading progress ring -->
  <div
    class="relative w-11 h-11 rounded-full bg-[#FFFFFF] border border-[#E7E5E4] shadow-[0_1px_2px_rgba(24,24,27,0.04)] inline-flex items-center justify-center"
    aria-label={`Reading progress ${progress}%`}
    title={`Reading progress: ${progress}%`}
  >
    <svg class="absolute inset-0 -rotate-90" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
      <circle
        cx="22"
        cy="22"
        r={radius}
        fill="none"
        stroke="#E7E5E4"
        stroke-width="2"
      />
      <circle
        cx="22"
        cy="22"
        r={radius}
        fill="none"
        stroke="#18181B"
        stroke-width="2"
        stroke-linecap="round"
        stroke-dasharray={circumference}
        stroke-dashoffset={dashOffset}
      />
    </svg>
    <span class="text-[11px] font-medium text-[#18181B] tabular-nums">{progress}%</span>
  </div>

  <!-- Copy link -->
  <div class="relative">
    <button
      type="button"
      onclick={copyLink}
      aria-label={copied ? 'Link copied' : 'Copy story link'}
      title={copied ? 'Link copied' : 'Copy link'}
      class="w-11 h-11 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[#18181B] hover:border-[#18181B] transition-colors inline-flex items-center justify-center cursor-pointer shadow-[0_1px_2px_rgba(24,24,27,0.04)]"
    >
      {#if copied}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      {:else}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
          <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 19.07" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      {/if}
    </button>
    {#if copied}
      <span
        role="status"
        class="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-[#18181B] text-[#FDFDFC] px-2.5 py-1 text-[11px] font-medium shadow-sm"
      >
        Copied
      </span>
    {/if}
  </div>

  <!-- Bookmark -->
  <BookmarkButton {slug} {title} variant="circle" size={17} />
</aside>

<!-- Mobile / tablet fixed hairline progress bar (zero content overlap) -->
<div
  aria-hidden="true"
  class="xl:hidden fixed top-0 inset-x-0 h-[2.5px] z-40 pointer-events-none bg-transparent"
>
  <div
    class="h-full bg-[#18181B] origin-left will-change-transform"
    style={`transform: scaleX(${progress / 100})`}
  ></div>
</div>
