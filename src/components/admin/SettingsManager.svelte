<script lang="ts">
  import type { SiteSettings } from '../../lib/server/settingsRepo';
  import {
    adminFetch,
    extractClipboardImage,
    formatApiError,
    safeJson,
    uploadImageFile,
  } from '../../lib/adminClient';

  interface Props {
    initialSettings: SiteSettings;
  }

  let { initialSettings }: Props = $props();

  let siteName = $state(initialSettings.siteName);
  let tagline = $state(initialSettings.tagline);
  let description = $state(initialSettings.description);
  let copyright = $state(initialSettings.copyright);
  let authorName = $state(initialSettings.authorName);
  let authorRole = $state(initialSettings.authorRole);
  let authorBio = $state(initialSettings.authorBio);
  let authorAvatar = $state(initialSettings.authorAvatar);
  let authorLocation = $state(initialSettings.authorLocation);
  let authorEmail = $state(initialSettings.authorEmail);

  let saving = $state(false);
  let uploading = $state(false);
  let message = $state('');
  let error = $state('');
  let fileInput = $state<HTMLInputElement | null>(null);

  async function save(event: SubmitEvent) {
    event.preventDefault();
    saving = true;
    message = '';
    error = '';

    try {
      const res = await adminFetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteName,
          tagline,
          description,
          copyright,
          authorName,
          authorRole,
          authorBio,
          authorAvatar,
          authorLocation,
          authorEmail,
        }),
      });
      const data = await safeJson(res);
      if (!res.ok) throw new Error(formatApiError(res, 'Could not save settings', data));
      message = 'Settings saved and live on the blog.';
    } catch (err) {
      error = err instanceof Error ? err.message : 'Save failed.';
    } finally {
      saving = false;
    }
  }

  async function handleAvatar(file: File) {
    if (uploading) return;
    if (file.type.startsWith('video/')) {
      error = 'Please choose an image file for your avatar, not a video.';
      return;
    }
    uploading = true;
    error = '';
    try {
      const uploaded = await uploadImageFile(file);
      if (uploaded.kind === 'video') {
        error = 'Please choose an image file for your avatar, not a video.';
        return;
      }
      authorAvatar = uploaded.url;
      message = 'Avatar uploaded — click Save changes to publish it.';
    } catch (err) {
      error = err instanceof Error ? err.message : 'Upload failed.';
    } finally {
      uploading = false;
    }
  }

  function onPaste(event: ClipboardEvent) {
    const file = extractClipboardImage(event, { allowVideo: false });
    if (!file) return;
    event.preventDefault();
    void handleAvatar(file);
  }
</script>

<div class="max-w-[780px] mx-auto px-4 sm:px-8 py-6 sm:py-10 pb-[max(2rem,env(safe-area-inset-bottom))]">
  <div class="pb-6 sm:pb-7 border-b border-[#E7E5E4]">
    <p class="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#68686E]">Configuration</p>
    <h1 class="mt-2 font-serif text-[34px] sm:text-[46px] font-normal leading-none tracking-[-0.025em] text-[#18181B]">
      Settings
    </h1>
    <p class="mt-2 text-[14px] text-[#68686E]">
      Update your single-author profile and public journal metadata without editing code.
    </p>
  </div>

  {#if error}
    <div role="alert" class="mt-5 rounded-xl border border-[#C5543E]/35 bg-[#C5543E]/6 px-4 py-2.5 text-[13px] text-[#8F3524]">
      {error}
    </div>
  {/if}
  {#if message}
    <div class="mt-5 rounded-xl bg-[#18181B] text-[#FDFDFC] px-4 py-2.5 text-[13px] w-fit">
      {message}
    </div>
  {/if}

  <form onsubmit={save} class="mt-6 sm:mt-8 space-y-6 sm:space-y-8">
    <!-- Author Profile -->
    <section class="rounded-2xl border border-[#E7E5E4] bg-[#FFFFFF] p-4 sm:p-6 space-y-5" onpaste={onPaste}>
      <h2 class="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#68686E]">
        Author Profile
      </h2>

      <div class="flex flex-wrap items-center gap-4 sm:gap-5 pb-4 border-b border-[#E7E5E4]">
        <img
          src={authorAvatar}
          alt={authorName}
          class="w-16 h-16 rounded-full object-cover border border-[#E7E5E4] bg-[#F5F5F4]"
        />
        <div class="space-y-1.5">
          <input
            bind:this={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            class="hidden"
            onchange={(e) => {
              const input = e.currentTarget as HTMLInputElement;
              const f = input.files?.[0];
              if (f) void handleAvatar(f);
              input.value = '';
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onclick={() => fileInput?.click()}
            class="h-10 sm:h-8 px-4 sm:px-3.5 rounded-full bg-[#18181B] text-[#FDFDFC] text-[13px] sm:text-[12px] font-medium cursor-pointer disabled:opacity-60"
          >
            {uploading ? 'Uploading...' : 'Upload avatar'}
          </button>
          <p class="hidden [@media(hover:hover)_and_(pointer:fine)]:block text-[12px] text-[#68686E]">
            Or paste an image anywhere inside this card.
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label for="st-aname" class="block text-[13px] font-medium text-[#18181B] mb-1">Display name</label>
          <input id="st-aname" type="text" required bind:value={authorName} class="w-full h-11 sm:h-10 px-3.5 rounded-xl border border-[#E7E5E4] bg-[#FDFDFC] text-[16px] sm:text-[14px] focus:outline-none focus:border-[#18181B]" />
        </div>
        <div>
          <label for="st-arole" class="block text-[13px] font-medium text-[#18181B] mb-1">Role</label>
          <input id="st-arole" type="text" bind:value={authorRole} class="w-full h-11 sm:h-10 px-3.5 rounded-xl border border-[#E7E5E4] bg-[#FDFDFC] text-[16px] sm:text-[14px] focus:outline-none focus:border-[#18181B]" />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label for="st-aloc" class="block text-[13px] font-medium text-[#18181B] mb-1">Location</label>
          <input id="st-aloc" type="text" bind:value={authorLocation} class="w-full h-11 sm:h-10 px-3.5 rounded-xl border border-[#E7E5E4] bg-[#FDFDFC] text-[16px] sm:text-[14px] focus:outline-none focus:border-[#18181B]" />
        </div>
        <div>
          <label for="st-aemail" class="block text-[13px] font-medium text-[#18181B] mb-1">Contact email or URL</label>
          <input id="st-aemail" type="text" bind:value={authorEmail} class="w-full h-11 sm:h-10 px-3.5 rounded-xl border border-[#E7E5E4] bg-[#FDFDFC] text-[16px] sm:text-[14px] focus:outline-none focus:border-[#18181B]" />
        </div>
      </div>

      <div>
        <label for="st-abio" class="block text-[13px] font-medium text-[#18181B] mb-1">Short biography</label>
        <textarea id="st-abio" rows="3" bind:value={authorBio} class="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E5E4] bg-[#FDFDFC] text-[16px] sm:text-[14px] leading-relaxed focus:outline-none focus:border-[#18181B]"></textarea>
      </div>
    </section>

    <!-- Site Metadata -->
    <section class="rounded-2xl border border-[#E7E5E4] bg-[#FFFFFF] p-4 sm:p-6 space-y-5">
      <h2 class="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#68686E]">
        Site Identity
      </h2>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label for="st-name" class="block text-[13px] font-medium text-[#18181B] mb-1">Blog name</label>
          <input id="st-name" type="text" required bind:value={siteName} class="w-full h-11 sm:h-10 px-3.5 rounded-xl border border-[#E7E5E4] bg-[#FDFDFC] text-[16px] sm:text-[14px] focus:outline-none focus:border-[#18181B]" />
        </div>
        <div>
          <label for="st-copy" class="block text-[13px] font-medium text-[#18181B] mb-1">Copyright line</label>
          <input id="st-copy" type="text" required bind:value={copyright} class="w-full h-11 sm:h-10 px-3.5 rounded-xl border border-[#E7E5E4] bg-[#FDFDFC] text-[16px] sm:text-[14px] focus:outline-none focus:border-[#18181B]" />
        </div>
      </div>

      <div>
        <label for="st-tag" class="block text-[13px] font-medium text-[#18181B] mb-1">Tagline</label>
        <input id="st-tag" type="text" bind:value={tagline} class="w-full h-11 sm:h-10 px-3.5 rounded-xl border border-[#E7E5E4] bg-[#FDFDFC] text-[16px] sm:text-[14px] focus:outline-none focus:border-[#18181B]" />
      </div>

      <div>
        <label for="st-desc" class="block text-[13px] font-medium text-[#18181B] mb-1">Meta description</label>
        <textarea id="st-desc" rows="2" bind:value={description} class="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E5E4] bg-[#FDFDFC] text-[16px] sm:text-[14px] leading-relaxed focus:outline-none focus:border-[#18181B]"></textarea>
      </div>
    </section>

    <div class="flex justify-end">
      <button
        type="submit"
        disabled={saving}
        class="w-full sm:w-auto h-12 sm:h-11 px-6 rounded-full bg-[#18181B] text-[#FDFDFC] text-[14px] font-medium hover:opacity-88 transition-opacity cursor-pointer disabled:opacity-60"
      >
        {saving ? 'Saving...' : 'Save changes'}
      </button>
    </div>
  </form>
</div>
