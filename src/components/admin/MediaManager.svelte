<script lang="ts">
  import type { MediaRecord } from '../../lib/server/uploads';
  import {
    adminFetch,
    extractClipboardImage,
    formatBytes,
    formatShortDate,
    uploadImageFile,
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
  let fileInput = $state<HTMLInputElement | null>(null);

  function showToast(msg: string) {
    toast = msg;
    window.setTimeout(() => {
      if (toast === msg) toast = '';
    }, 2400);
  }

  async function handleUpload(file: File) {
    uploading = true;
    error = '';
    try {
      const uploaded = await uploadImageFile(file);
      items = [uploaded, ...items];
      showToast('Image uploaded safely.');
    } catch (err) {
      error = err instanceof Error ? err.message : 'Upload failed.';
    } finally {
      uploading = false;
    }
  }

  async function removeItem(id: string) {
    try {
      const res = await adminFetch(`/api/admin/media/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      items = items.filter((i) => i.id !== id);
      pendingDeleteId = null;
      showToast('Image deleted.');
    } catch (err) {
      error = err instanceof Error ? err.message : 'Delete failed.';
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
      const file = extractClipboardImage(event);
      if (!file) return;
      event.preventDefault();
      void handleUpload(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });
</script>

<div class="max-w-[1080px] mx-auto px-5 sm:px-8 py-8 sm:py-10">
  <div class="pb-7 border-b border-[#E7E5E4] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
    <div>
      <p class="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#68686E]">Library</p>
      <h1 class="mt-2 font-serif text-[38px] sm:text-[46px] font-normal leading-none tracking-[-0.025em] text-[#18181B]">
        Media
      </h1>
    </div>

    <div>
      <input
        bind:this={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        class="hidden"
        onchange={(e) => {
          const f = (e.currentTarget as HTMLInputElement).files?.[0];
          if (f) void handleUpload(f);
        }}
      />
      <button
        type="button"
        disabled={uploading}
        onclick={() => fileInput?.click()}
        class="h-11 px-5 rounded-full bg-[#18181B] text-[#FDFDFC] text-[14px] font-medium hover:opacity-88 transition-opacity cursor-pointer disabled:opacity-60"
      >
        {uploading ? 'Validating & uploading...' : '+ Upload image'}
      </button>
    </div>
  </div>

  <!-- Drop / Paste Zone -->
  <div
    class="mt-6 rounded-2xl border border-dashed border-[#D4CFC6] bg-[#FCF8F0]/60 px-6 py-8 text-center"
    role="region"
    aria-label="Image drop zone"
    ondragover={(e) => e.preventDefault()}
    ondrop={(e) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f) void handleUpload(f);
    }}
  >
    <p class="font-serif text-[22px] text-[#18181B]">
      Paste any image (<kbd class="font-sans text-[13px] px-1.5 py-0.5 rounded bg-[#FFFFFF] border border-[#E7E5E4]">Ctrl+V</kbd>) or drop it here
    </p>
    <p class="text-[13px] text-[#68686E] mt-1.5">
      Verified by magic bytes: JPEG, PNG, WebP, GIF, or AVIF up to 10 MB. SVG and scripts are blocked.
    </p>
  </div>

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
    <div class="py-16 text-center">
      <p class="font-serif text-[22px] text-[#18181B]">No uploaded images yet</p>
      <p class="text-[14px] text-[#68686E] mt-1">Uploaded photos appear here and in the story editor library.</p>
    </div>
  {:else}
    <div class="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {#each items as item (item.id)}
        <article class="rounded-2xl border border-[#E7E5E4] bg-[#FFFFFF] overflow-hidden flex flex-col">
          <div class="aspect-[16/10] bg-[#F5F5F4] overflow-hidden">
            <img src={item.url} alt={item.originalName} class="w-full h-full object-cover" loading="lazy" />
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
                class="h-8 px-3 rounded-full border border-[#E7E5E4] bg-[#FDFDFC] text-[12px] font-medium text-[#18181B] hover:border-[#18181B] cursor-pointer"
              >
                Copy URL
              </button>
              <button
                type="button"
                onclick={() => copy(`![${item.originalName}](${item.url})`, 'Markdown')}
                class="h-8 px-3 rounded-full border border-[#E7E5E4] bg-[#FDFDFC] text-[12px] font-medium text-[#18181B] hover:border-[#18181B] cursor-pointer"
              >
                Markdown
              </button>
              {#if pendingDeleteId === item.id}
                <div class="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onclick={() => removeItem(item.id)}
                    class="h-8 px-3 rounded-full bg-[#C5543E] text-[#FDFDFC] text-[12px] font-medium cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onclick={() => (pendingDeleteId = null)}
                    class="h-8 px-2 text-[12px] text-[#68686E] hover:text-[#18181B] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              {:else}
                <button
                  type="button"
                  onclick={() => (pendingDeleteId = item.id)}
                  class="h-8 px-2.5 text-[12px] text-[#68686E] hover:text-[#C5543E] cursor-pointer ml-auto"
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
