<script lang="ts">
  import type { StoryRecord } from '../../lib/server/storiesRepo';
  import { adminFetch, formatApiError, safeJson } from '../../lib/adminClient';

  interface Props {
    initialStories: StoryRecord[];
    stats: {
      total: number;
      published: number;
      drafts: number;
      featured: number;
      uploads: number;
    };
  }

  let { initialStories, stats }: Props = $props();

  let stories = $state<StoryRecord[]>(initialStories);
  let statusFilter = $state<'all' | 'published' | 'draft' | 'featured'>('all');
  let query = $state('');
  let pendingDeleteId = $state<string | null>(null);
  let busyIds = $state<Set<string>>(new Set());
  let toast = $state('');

  function setBusy(id: string, busy: boolean) {
    const next = new Set(busyIds);
    if (busy) next.add(id);
    else next.delete(id);
    busyIds = next;
  }

  const computedStats = $derived({
    total: stories.length,
    published: stories.filter((s) => s.status === 'published').length,
    drafts: stories.filter((s) => s.status === 'draft').length,
    featured: stories.filter((s) => s.featured).length,
    uploads: stats.uploads,
  });

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return stories.filter((s) => {
      if (statusFilter === 'featured' && !s.featured) return false;
      if ((statusFilter === 'published' || statusFilter === 'draft') && s.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.fullTitle.toLowerCase().includes(q) ||
        s.topic.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q)
      );
    });
  });

  function showToast(message: string) {
    toast = message;
    window.setTimeout(() => {
      if (toast === message) toast = '';
    }, 2400);
  }

  async function toggleStatus(story: StoryRecord) {
    if (busyIds.has(story.id)) return;
    setBusy(story.id, true);
    const nextStatus = story.status === 'published' ? 'draft' : 'published';
    try {
      const res = await adminFetch(`/api/admin/stories/${story.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: story.slug,
          title: story.title,
          titleItalic: story.titleItalic || null,
          topic: story.topic,
          status: nextStatus,
          publishedAt: story.publishedAt,
          readTime: story.readTime,
          excerpt: story.excerpt,
          bodyMarkdown: story.bodyMarkdown,
          coverImage: story.coverImage,
          coverAlt: story.coverAlt,
          featured: story.featured,
          featuredOrder: story.featuredOrder || null,
        }),
      });
      const data = await safeJson<{ story: StoryRecord }>(res);
      if (!res.ok || !data.story) throw new Error(formatApiError(res, 'Update failed', data));
      stories = stories.map((s) => (s.id === story.id ? data.story! : s));
      showToast(nextStatus === 'published' ? 'Story published.' : 'Moved to drafts.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(story.id, false);
    }
  }

  async function toggleFeatured(story: StoryRecord) {
    if (busyIds.has(story.id)) return;
    setBusy(story.id, true);
    try {
      const res = await adminFetch(`/api/admin/stories/${story.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: story.slug,
          title: story.title,
          titleItalic: story.titleItalic || null,
          topic: story.topic,
          status: story.status,
          publishedAt: story.publishedAt,
          readTime: story.readTime,
          excerpt: story.excerpt,
          bodyMarkdown: story.bodyMarkdown,
          coverImage: story.coverImage,
          coverAlt: story.coverAlt,
          featured: !story.featured,
          featuredOrder: !story.featured ? (story.featuredOrder || 1) : null,
        }),
      });
      const data = await safeJson<{ story: StoryRecord }>(res);
      if (!res.ok || !data.story) throw new Error(formatApiError(res, 'Update failed', data));
      stories = stories.map((s) => (s.id === story.id ? data.story! : s));
      showToast(!story.featured ? 'Added to featured carousel.' : 'Removed from featured.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(story.id, false);
    }
  }

  async function confirmDelete(id: string) {
    if (busyIds.has(id)) return;
    setBusy(id, true);
    try {
      const res = await adminFetch(`/api/admin/stories/${id}`, { method: 'DELETE' });
      const data = await safeJson(res);
      if (!res.ok) throw new Error(formatApiError(res, 'Delete failed', data));
      stories = stories.filter((s) => s.id !== id);
      pendingDeleteId = null;
      showToast('Story deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusy(id, false);
    }
  }
</script>

<div class="max-w-[1080px] mx-auto px-4 sm:px-8 py-5 sm:py-10 pb-[max(2rem,env(safe-area-inset-bottom))]">
  <!-- Header -->
  <div class="flex items-end justify-between gap-3 pb-4 sm:pb-6 border-b border-[#E7E5E4]">
    <div>
      <p class="text-[11px] sm:text-[12px] font-semibold uppercase tracking-[0.14em] text-[#68686E]">Workspace</p>
      <h1 class="mt-1 sm:mt-2 font-serif text-[32px] sm:text-[46px] font-normal leading-none tracking-[-0.025em] text-[#18181B]">
        Stories
      </h1>
    </div>

    <a
      href="/admin/editor"
      class="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#18181B] text-[#FDFDFC] px-4 sm:px-5 h-10 sm:h-11 text-[13px] sm:text-[14px] font-medium hover:opacity-88 transition-opacity w-fit shrink-0"
    >
      <span>+ New story</span>
    </a>
  </div>

  <!-- Minimal hairline KPI bar (compact 4+link on mobile so stories sit above the fold) -->
  <div class="grid grid-cols-4 sm:grid-cols-5 border-b border-[#E7E5E4]">
    <button
      type="button"
      onclick={() => (statusFilter = 'all')}
      class="py-2.5 sm:py-3.5 px-2 sm:px-4 text-left border-r border-[#E7E5E4] hover:bg-[#F5F5F4]/60 transition-colors cursor-pointer"
    >
      <p class="text-[11px] sm:text-[12px] text-[#68686E]">Total</p>
      <p class="font-serif text-[22px] sm:text-[28px] text-[#18181B] tabular-nums leading-tight mt-0.5">{computedStats.total}</p>
    </button>
    <button
      type="button"
      onclick={() => (statusFilter = 'published')}
      class="py-2.5 sm:py-3.5 px-2 sm:px-4 text-left border-r border-[#E7E5E4] hover:bg-[#F5F5F4]/60 transition-colors cursor-pointer"
    >
      <p class="text-[11px] sm:text-[12px] text-[#68686E]">Published</p>
      <p class="font-serif text-[22px] sm:text-[28px] text-[#18181B] tabular-nums leading-tight mt-0.5">{computedStats.published}</p>
    </button>
    <button
      type="button"
      onclick={() => (statusFilter = 'draft')}
      class="py-2.5 sm:py-3.5 px-2 sm:px-4 text-left border-r border-[#E7E5E4] hover:bg-[#F5F5F4]/60 transition-colors cursor-pointer"
    >
      <p class="text-[11px] sm:text-[12px] text-[#68686E]">Draft</p>
      <p class="font-serif text-[22px] sm:text-[28px] text-[#18181B] tabular-nums leading-tight mt-0.5">{computedStats.drafts}</p>
    </button>
    <button
      type="button"
      onclick={() => (statusFilter = 'featured')}
      class="py-2.5 sm:py-3.5 px-2 sm:px-4 text-left sm:border-r border-[#E7E5E4] hover:bg-[#F5F5F4]/60 transition-colors cursor-pointer"
    >
      <p class="text-[11px] sm:text-[12px] text-[#68686E]">Featured</p>
      <p class="font-serif text-[22px] sm:text-[28px] text-[#18181B] tabular-nums leading-tight mt-0.5">{computedStats.featured}</p>
    </button>
    <a
      href="/admin/media"
      class="hidden sm:block py-3.5 px-4 hover:bg-[#F5F5F4]/60 transition-colors"
    >
      <p class="text-[12px] text-[#68686E]">Custom uploads →</p>
      <p class="font-serif text-[28px] text-[#18181B] tabular-nums leading-tight mt-0.5">{computedStats.uploads}</p>
    </a>
  </div>

  <!-- Filter toolbar -->
  <div class="py-3.5 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-[#E7E5E4]">
    <div class="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
      {#each (['all', 'published', 'draft', 'featured'] as const) as opt}
        {@const active = statusFilter === opt}
        <button
          type="button"
          onclick={() => (statusFilter = opt)}
          class={`shrink-0 rounded-full h-10 sm:h-9 px-3.5 sm:px-4 text-[13px] font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
            active
              ? 'bg-[#18181B] text-[#FDFDFC]'
              : 'bg-[#FFFFFF] text-[#18181B] border border-[#E7E5E4] hover:border-[#18181B]'
          }`}
        >
          {opt}
        </button>
      {/each}
    </div>

    <input
      type="text"
      bind:value={query}
      placeholder="Filter by title, topic, or slug..."
      class="w-full sm:w-72 h-11 sm:h-9 px-3.5 rounded-full bg-[#FFFFFF] border border-[#E7E5E4] text-[16px] sm:text-[13px] text-[#18181B] placeholder:text-[#68686E] focus:outline-none focus:border-[#18181B]"
    />
  </div>

  {#if toast}
    <div class="mt-4 rounded-xl bg-[#18181B] text-[#FDFDFC] px-4 py-2.5 text-[13px] w-fit">
      {toast}
    </div>
  {/if}

  <!-- Hairline-divided stories list -->
  {#if filtered.length === 0}
    <div class="py-20 text-center">
      <p class="font-serif text-[24px] text-[#18181B]">No matching stories</p>
      <p class="text-[14px] text-[#68686E] mt-1">Adjust your filter or write a new essay.</p>
    </div>
  {:else}
    <div class="divide-y divide-[#E7E5E4]">
      {#each filtered as story (story.id)}
        <div class="py-4 sm:py-5 flex flex-col lg:flex-row lg:items-center gap-3.5 sm:gap-4 justify-between">
          <div class="flex items-start gap-3.5 sm:gap-4 min-w-0">
            <a href={`/admin/editor/${story.id}`} class="shrink-0 w-20 sm:w-24 aspect-[16/10] rounded-lg overflow-hidden bg-[#F5F5F4] block border border-[#E7E5E4]">
              <img src={story.coverImage} alt={story.coverAlt} class="w-full h-full object-cover" />
            </a>

            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[12px]">
                <span class="font-semibold text-[#18181B]">{story.topic}</span>
                <span
                  class={`px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                    story.status === 'published'
                      ? 'bg-[#F4F4F2] text-[#18181B] border border-[#E7E5E4]'
                      : 'bg-[#FCF8F0] text-[#1E2E42] border border-[#E7E5E4]'
                  }`}
                >
                  {story.status}
                </span>
                {#if story.featured}
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-medium border border-[#E7E5E4] text-[#52525B]">
                    Featured
                  </span>
                {/if}
              </div>

              <a
                href={`/admin/editor/${story.id}`}
                class="block font-serif text-[20px] sm:text-[22px] leading-snug text-[#18181B] hover:opacity-70 transition-opacity line-clamp-2 mt-1"
              >
                {story.fullTitle}
              </a>

              <p class="text-[12px] text-[#68686E] mt-1">
                {story.formattedDateTime} · {story.readTime}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={`/admin/editor/${story.id}`}
              class="h-10 sm:h-8 px-4 sm:px-3.5 rounded-full bg-[#18181B] text-[#FDFDFC] text-[13px] sm:text-[12px] font-medium hover:opacity-88 transition-opacity inline-flex items-center"
            >
              Edit
            </a>

            <a
              href={`/stories/${story.slug}${story.status === 'draft' ? '?preview=1' : ''}`}
              target="_blank"
              rel="noopener"
              class="h-10 sm:h-8 px-3.5 sm:px-3 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[13px] sm:text-[12px] font-medium text-[#52525B] hover:text-[#18181B] hover:border-[#18181B] transition-colors inline-flex items-center"
            >
              {story.status === 'draft' ? 'Preview ↗' : 'View ↗'}
            </a>

            <button
              type="button"
              disabled={busyIds.has(story.id)}
              onclick={() => toggleStatus(story)}
              class="h-10 sm:h-8 px-3.5 sm:px-3 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[13px] sm:text-[12px] font-medium text-[#18181B] hover:border-[#18181B] transition-colors cursor-pointer disabled:opacity-50"
            >
              {story.status === 'published' ? 'Unpublish' : 'Publish'}
            </button>

            <button
              type="button"
              disabled={busyIds.has(story.id)}
              onclick={() => toggleFeatured(story)}
              class="h-10 sm:h-8 px-3.5 sm:px-3 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[13px] sm:text-[12px] font-medium text-[#18181B] hover:border-[#18181B] transition-colors cursor-pointer disabled:opacity-50"
            >
              {story.featured ? 'Unfeature' : 'Feature'}
            </button>

            {#if pendingDeleteId === story.id}
              <button
                type="button"
                disabled={busyIds.has(story.id)}
                onclick={() => confirmDelete(story.id)}
                class="h-10 sm:h-8 px-3.5 sm:px-3 rounded-full bg-[#C5543E] text-[#FDFDFC] text-[13px] sm:text-[12px] font-medium cursor-pointer disabled:opacity-50"
              >
                Confirm
              </button>
              <button
                type="button"
                onclick={() => (pendingDeleteId = null)}
                class="h-10 sm:h-8 px-3 sm:px-2.5 text-[13px] sm:text-[12px] text-[#68686E] hover:text-[#18181B] cursor-pointer"
              >
                Cancel
              </button>
            {:else}
              <button
                type="button"
                onclick={() => (pendingDeleteId = story.id)}
                class="h-10 sm:h-8 px-3 sm:pl-3 sm:ml-1 sm:border-l sm:border-[#E7E5E4] sm:pr-1 text-[13px] sm:text-[12px] text-[#68686E] hover:text-[#C5543E] transition-colors cursor-pointer"
              >
                Delete
              </button>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>
