<script lang="ts">
  import type { MediaRecord } from '../../lib/server/uploads';
  import {
    adminFetch,
    extractClipboardImage,
    formatApiError,
    formatBytes,
    formatShortDate,
    safeJson,
    sanitizeMarkdownAlt,
    uploadMediaFile,
  } from '../../lib/adminClient';

  interface Props {
    initialMedia: MediaRecord[];
  }

  let { initialMedia }: Props = $props();

  let items = $state<MediaRecord[]>(initialMedia);
  let uploading = $state(false);
  let toast = $state('');
  let error = $state('');
  let pendingDeleteId = $state<string | null>(null);
  let busyIds = $state<Set<string>>(new Set());
  let fileInput = $state<HTMLInputElement | null>(null);

  function setBusy(id: string, busy: boolean) {
    const next = new Set(busyIds);
    if (busy) next.add(id);
    else next.delete(id);
    busyIds = next;
  }

  function showToast(msg: string) {
    toast = msg;
    window.setTimeout(() => {
      if (toast === msg) toast = '';
    }, 2600);
  }

  async function handleUploads(files: FileList | File[]) {
    if (uploading) return;
    const list = Array.from(files);
    if (list.length === 0) return;

    uploading = true;
    error = '';
    let count = 0;
    const failures: string[] = [];
    try {
      for (const file of list) {
        try {
          const uploaded = await uploadMediaFile(file);
          items = [uploaded, ...items];
          count += 1;
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'Upload failed';
          failures.push(`${file.name || 'file'}: ${reason}`);
        }
      }
      if (count > 0) {
        showToast(count === 1 ? 'File uploaded safely.' : `${count} files uploaded safely.`);
      }
      if (failures.length > 0) {
        error = `Failed: ${failures.join(' · ')}`;
      }
    } finally {
      uploading = false;
    }
  }

  async function removeItem(id: string) {
    if (busyIds.has(id)) return;
    setBusy(id, true);
    error = '';
    try {
      const res = await adminFetch(`/api/admin/media/${id}`, { method: 'DELETE' });
      const data = await safeJson(res);
      if (!res.ok) throw new Error(formatApiError(res, 'Delete failed', data));
      items = items.filter((i) => i.id !== id);
      pendingDeleteId = null;
      showToast('File deleted.');
    } catch (err) {
      error = err instanceof Error ? err.message : 'Delete failed.';
    } finally {
      setBusy(id, false);
    }
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied.`);
    } catch {
      error = 'Could not copy to clipboard.';
    }
  }

  $effect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const file = extractClipboardImage(event, { allowVideo: true });
      if (!file) return;
      event.preventDefault();
      void handleUploads([file]);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });
</script>

<div class="max-w-[1080px] mx-auto px-4 sm:px-8 py-6 sm:py-10 pb-[max(2rem,env(safe-area-inset-bottom))]">
  <div class="pb-6 sm:pb-7 border-b border-[#E7E5E4] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
    <div>
      <p class="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#68686E]">Library</p>
      <h1 class="mt-2 font-serif text-[34px] sm:text-[46px] font-normal leading-none tracking-[-0.025em] text-[#18181B]">
        Media
      </h1>
    </div>

    <div>
      <input
        bind:this={fileInput}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm"
        class="hidden"
        onchange={(e) => {
          const input = e.currentTarget as HTMLInputElement;
          if (input.files?.length) void handleUploads(input.files);
          input.value = '';
        }}
      />
      {#if items.length > 0}
        <button
          type="button"
          disabled={uploading}
          onclick={() => fileInput?.click()}
          class="w-full sm:w-auto h-11 px-5 rounded-full bg-[#18181B] text-[#FDFDFC] text-[14px] font-medium hover:opacity-88 transition-opacity cursor-pointer disabled:opacity-60"
        >
          {uploading ? 'Validating & uploading...' : '+ Upload media'}
        </button>
      {/if}
    </div>
  </div>

  <!-- Tap / Drop / Paste Zone -->
  <button
    type="button"
    disabled={uploading}
    onclick={() => fileInput?.click()}
    ondragover={(e) => e.preventDefault()}
    ondrop={(e) => {
      e.preventDefault();
      if (e.dataTransfer?.files?.length) void handleUploads(e.dataTransfer.files);
    }}
    class="mt-6 w-full rounded-2xl border border-dashed border-[#D4CFC6] bg-[#FCF8F0]/60 hover:border-[#18181B]/40 transition-colors px-5 sm:px-6 py-7 sm:py-8 text-center cursor-pointer disabled:opacity-60"
  >
    <p class="font-serif text-[20px] sm:text-[22px] text-[#18181B]">
      <span class="sm:hidden">Tap to upload photos, GIFs, or videos</span>
      <span class="hidden sm:inline">
        Paste an image (<kbd class="font-sans text-[13px] px-1.5 py-0.5 rounded bg-[#FFFFFF] border border-[#E7E5E4]">Ctrl+V</kbd>) or drop photos, GIFs, and videos here
      </span>
    </p>
    <p class="text-[13px] text-[#68686E] mt-1.5">
      JPEG, PNG, GIF, WebP, or AVIF (up to 10 MB) and MP4 or WebM videos (up to 50 MB). SVG and scripts are blocked.
    </p>
  </button>

  {#if error}
    <div role="alert" class="mt-4 rounded-xl border border-[#C5543E]/35 bg-[#C5543E]/6 px-4 py-2.5 text-[13px] text-[#8F3524]">
      {error}
    </div>
  {/if}
  {#if toast}
    <div class="mt-4 rounded-xl bg-[#18181B] text-[#FDFDFC] px-4 py-2.5 text-[13px] w-fit">
      {toast}
    </div>
  {/if}

  {#if items.length === 0}
    <div class="py-12 sm:py-16 text-center max-w-[440px] mx-auto">
      <p class="font-serif text-[22px] text-[#18181B]">No custom uploads yet</p>
      <p class="text-[14px] text-[#68686E] mt-1.5 leading-relaxed">
        Seeded project screenshots are already built into the Story Editor library. New uploads appear here.
      </p>
    </div>
  {:else}
    <div class="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
      {#each items as item (item.id)}
        <article class="rounded-2xl border border-[#E7E5E4] bg-[#FFFFFF] overflow-hidden flex flex-col">
          <div class="relative aspect-[16/10] bg-[#18181B] overflow-hidden">
            {#if item.kind === 'video'}
              <video src={item.url} controls playsinline preload="metadata" class="w-full h-full object-cover"></video>
              <span class="pointer-events-none absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#18181B]/85 text-[#FDFDFC] text-[10px] font-semibold tracking-[0.06em]">VIDEO</span>
            {:else}
              <img src={item.url} alt={item.originalName} class="w-full h-full object-cover bg-[#F5F5F4]" loading="lazy" />
              {#if item.kind === 'gif'}
                <span class="pointer-events-none absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#18181B]/85 text-[#FDFDFC] text-[10px] font-semibold tracking-[0.06em]">GIF</span>
              {/if}
            {/if}
          </div>
          <div class="p-4 flex-1 flex flex-col justify-between gap-3">
            <div>
              <p class="text-[13px] font-medium text-[#18181B] truncate">{item.originalName}</p>
              <p class="text-[12px] text-[#68686E] mt-0.5 tabular-nums">
                {formatBytes(item.sizeBytes)} · {formatShortDate(item.createdAt)}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onclick={() => copy(item.url, 'URL')}
                class="h-10 sm:h-8 px-3.5 sm:px-3 rounded-full border border-[#E7E5E4] bg-[#FDFDFC] text-[13px] sm:text-[12px] font-medium text-[#18181B] hover:border-[#18181B] cursor-pointer"
              >
                Copy URL
              </button>
              <button
                type="button"
                onclick={() =>
                  copy(
                    `![${sanitizeMarkdownAlt(item.originalName) || (item.kind === 'video' ? 'Demo video' : 'Image')}](${item.url})`,
                    'Markdown'
                  )
                }
                class="h-10 sm:h-8 px-3.5 sm:px-3 rounded-full border border-[#E7E5E4] bg-[#FDFDFC] text-[13px] sm:text-[12px] font-medium text-[#18181B] hover:border-[#18181B] cursor-pointer"
              >
                Markdown
              </button>
              {#if pendingDeleteId === item.id}
                <div class="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    disabled={busyIds.has(item.id)}
                    onclick={() => removeItem(item.id)}
                    class="h-10 sm:h-8 px-3.5 sm:px-3 rounded-full bg-[#C5543E] text-[#FDFDFC] text-[13px] sm:text-[12px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    {busyIds.has(item.id) ? 'Deleting...' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onclick={() => (pendingDeleteId = null)}
                    class="h-10 sm:h-8 px-2.5 sm:px-2 text-[13px] sm:text-[12px] text-[#68686E] hover:text-[#18181B] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              {:else}
                <button
                  type="button"
                  onclick={() => (pendingDeleteId = item.id)}
                  class="h-10 sm:h-8 px-3 sm:px-2.5 text-[13px] sm:text-[12px] text-[#68686E] hover:text-[#C5543E] cursor-pointer ml-auto"
                >
                  Delete
                </button>
              {/if}
            </div>
          </div>
        </article>
      {/each}
    </div>
  {/if}
</div>
