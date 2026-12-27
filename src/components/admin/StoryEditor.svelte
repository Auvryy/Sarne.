<script lang="ts">
  import { TOPICS, type Topic } from '../../config/site';
  import type { StampPalette, StorySummary } from '../../lib/stories';
  import type { StoryRecord } from '../../lib/server/storiesRepo';
  import type { MediaRecord } from '../../lib/server/uploads';
  import {
    adminFetch,
    extractClipboardImage,
    formatApiError,
    isGifUrl,
    isVideoUrl,
    safeJson,
    sanitizeMarkdownAlt,
    uploadImageFile,
    uploadMediaFile,
  } from '../../lib/adminClient';
  import { openPostcard } from '../../lib/readingList.svelte';
  import { buildStampSvg, svgToDataUrl } from '../../lib/stamps';

  interface Props {
    initialStory?: StoryRecord | null;
    mediaItems: MediaRecord[];
  }

  let { initialStory = null, mediaItems = [] }: Props = $props();

  const STAMP_PALETTES: StampPalette[] = [
    'alpine',
    'terracotta',
    'coastal',
    'ceramic',
    'gallery',
    'camera',
    'morning',
    'listening',
    'botanical',
  ];

  const PROJECT_COVERS = [
    '/images/projects/formue-workbench.png',
    '/images/projects/formue-workbench-light.png',
    '/images/projects/formue-landing.png',
    '/images/projects/formue-tokens.png',
    '/images/projects/auvry-desk.webp',
    '/images/projects/auvry-board.webp',
    '/images/projects/auvry-channel.webp',
    '/images/projects/zeezty.webp',
    '/images/projects/zeezty-matcha.png',
    '/images/projects/zeezty-mango.png',
    '/images/projects/xagy.webp',
    '/images/projects/snarx.webp',
    '/images/projects/surios.webp',
    '/images/projects/bagoo.webp',
  ];

  const PROJECT_VIDEOS = [
    '/images/projects/xagy-demo.mp4',
    '/images/projects/auvry-intro.mp4',
  ];

  const TOPIC_DEFAULT_COVER: Record<Topic, string> = {
    Design: '/images/projects/formue-workbench.png',
    Tooling: '/images/projects/xagy.webp',
    Security: '/images/projects/snarx.webp',
    Systems: '/images/projects/surios.webp',
    Notes: '/images/projects/auvry-board.webp',
  };

  function handleTopicChange() {
    if (!storyId && !coverManuallySelected && PROJECT_COVERS.includes(coverImage)) {
      coverImage = TOPIC_DEFAULT_COVER[topic];
    }
  }

  let storyId = $state<string | null>(initialStory?.id || null);
  let savedSlug = $state(initialStory?.slug || '');
  let savedStatus = $state<'draft' | 'published'>(initialStory?.status || 'draft');
  let coverManuallySelected = $state(Boolean(initialStory?.coverImage));
  let title = $state(initialStory?.title || '');
  let titleItalic = $state(initialStory?.titleItalic || '');
  let slug = $state(initialStory?.slug || '');
  let slugManuallyEdited = $state(Boolean(initialStory?.slug));
  let topic = $state<Topic>(initialStory?.topic || 'Design');
  let status = $state<'draft' | 'published'>(initialStory?.status || 'draft');
  function splitPublishedAt(value?: string): { date: string; time: string } {
    const raw = (value || '').trim();
    const match = raw.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})/);
    if (match) return { date: match[1], time: match[2] };
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { date: raw, time: '09:00' };
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
      time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    };
  }

  const initialDateTime = splitPublishedAt(initialStory?.publishedAt);
  let publishDate = $state(initialDateTime.date);
  let publishTime = $state(initialDateTime.time);
  const publishedAt = $derived(`${publishDate}T${publishTime || '09:00'}`);

  function setPublishedToNow() {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    publishDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    publishTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }
  let excerpt = $state(initialStory?.excerpt || '');
  let bodyMarkdown = $state(
    initialStory?.bodyMarkdown ||
      'Write your essay here. Paste any screenshot directly into the editor to upload it.\n\n## Subheading\n\nContinue your thoughts...\n\n[postcard]'
  );
  let coverImage = $state(initialStory?.coverImage || '/images/projects/formue-workbench.png');
  let coverAlt = $state(initialStory?.coverAlt || '');
  let featured = $state(initialStory?.featured || false);
  let featuredOrder = $state<number>(initialStory?.featuredOrder || 1);

  let postcardLocation = $state(initialStory?.postcard.location || 'Philippines');
  let postcardStampLabel = $state(initialStory?.postcard.stampLabel || 'SARNE');
  let postcardStampPalette = $state<StampPalette>(
    initialStory?.postcard.stampPalette || 'terracotta'
  );
  let postcardGreeting = $state(initialStory?.postcard.greeting || 'Hey there,');
  let postcardNote = $state(
    initialStory?.postcard.note || 'Thanks for reading about what I am building.'
  );
  let postcardSignature = $state(initialStory?.postcard.signature || '— Andy');

  let mode = $state<'write' | 'preview'>('write');
  let previewHtml = $state('');
  let previewLoading = $state(false);
  let saving = $state(false);
  let uploadingCover = $state(false);
  let uploadingBody = $state(false);
  let message = $state('');
  let error = $state('');
  let libraryOpen = $state(false);
  let libraryTarget = $state<'cover' | 'body'>('cover');
  let media = $state<MediaRecord[]>(mediaItems);
  let bodyTextarea = $state<HTMLTextAreaElement | null>(null);
  let coverFileInput = $state<HTMLInputElement | null>(null);
  let bodyFileInput = $state<HTMLInputElement | null>(null);

  const wordCount = $derived(
    bodyMarkdown
      .replace(/\[postcard\]/gi, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length
  );
  const readTime = $derived(`${Math.max(1, Math.round(wordCount / 200))} min read`);
  const stampPreviewUrl = $derived(
    svgToDataUrl(buildStampSvg(postcardStampLabel || 'SARNE', postcardStampPalette))
  );

  function autoSlug(value: string) {
    if (slugManuallyEdited) return;
    slug = value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72);
  }

  function flashMessage(msg: string) {
    message = msg;
    window.setTimeout(() => {
      if (message === msg) message = '';
    }, 2800);
  }

  function formatPreviewDate(dateStr: string): string {
    const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return dateStr;
    const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    if (Number.isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(d);
  }

  function snapshotState(): string {
    return JSON.stringify({
      title,
      titleItalic,
      slug,
      topic,
      status,
      publishDate,
      publishTime,
      excerpt,
      bodyMarkdown,
      coverImage,
      coverAlt,
      featured,
      featuredOrder,
      postcardLocation,
      postcardStampLabel,
      postcardStampPalette,
      postcardGreeting,
      postcardNote,
      postcardSignature,
    });
  }

  let savedSnapshot = $state(snapshotState());
  const isDirty = $derived(snapshotState() !== savedSnapshot);

  function buildStoryPayload() {
    const orderVal = Number.isInteger(featuredOrder)
      ? Math.min(Math.max(featuredOrder, 1), 10)
      : 1;
    return {
      slug: slug.trim() || undefined,
      title: title.trim(),
      titleItalic: titleItalic.trim() || null,
      topic,
      status,
      publishedAt,
      readTime,
      excerpt: excerpt.trim(),
      bodyMarkdown,
      coverImage: coverImage.trim(),
      coverAlt: coverAlt.trim() || `Cover image for ${title.trim() || 'story'}`,
      featured,
      featuredOrder: featured ? orderVal : null,
      postcard: {
        location: postcardLocation.trim() || 'Elsewhere',
        stampLabel: (postcardStampLabel.trim() || 'SARNE').toUpperCase().slice(0, 14),
        stampPalette: postcardStampPalette,
        greeting: postcardGreeting.trim() || 'Dear reader,',
        note: postcardNote.trim() || 'A quiet note.',
        signature: postcardSignature.trim() || '— Sarne',
      },
    };
  }

  async function saveStory(overrideStatus?: 'draft' | 'published') {
    if (saving) return;
    error = '';
    if (!title.trim()) {
      error = 'Please enter a story title before saving.';
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(publishDate)) {
      error = 'Please choose a valid publish date.';
      return;
    }
    if (featured && (!Number.isInteger(featuredOrder) || featuredOrder < 1 || featuredOrder > 10)) {
      error = 'Featured order must be a whole number from 1 to 10.';
      return;
    }
    if (overrideStatus) status = overrideStatus;
    saving = true;

    try {
      const payload = buildStoryPayload();
      const url = storyId ? `/api/admin/stories/${storyId}` : '/api/admin/stories';
      const method = storyId ? 'PUT' : 'POST';

      const res = await adminFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await safeJson<{ story: StoryRecord }>(res);
      if (!res.ok || !data.story) {
        throw new Error(formatApiError(res, 'Could not save story', data));
      }

      const saved: StoryRecord = data.story;
      const isNew = !storyId;
      storyId = saved.id;
      savedSlug = saved.slug;
      savedStatus = saved.status;
      slug = saved.slug;
      slugManuallyEdited = true;
      savedSnapshot = snapshotState();

      if (isNew && typeof window !== 'undefined') {
        window.history.replaceState({}, '', `/admin/editor/${saved.id}`);
      }
      flashMessage(saved.status === 'published' ? 'Published live.' : 'Draft saved.');
    } catch (err) {
      error = err instanceof Error ? err.message : 'Save failed.';
    } finally {
      saving = false;
    }
  }

  async function switchToPreview() {
    mode = 'preview';
    previewLoading = true;
    error = '';
    try {
      const res = await adminFetch('/api/admin/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markdown: bodyMarkdown, location: postcardLocation }),
      });
      const data = await safeJson<{ html: string }>(res);
      if (!res.ok || typeof data.html !== 'string') {
        error = formatApiError(res, 'Preview failed', data);
        return;
      }
      previewHtml = data.html;
    } catch (err) {
      error = err instanceof Error ? err.message : 'Could not render preview.';
    } finally {
      previewLoading = false;
    }
  }

  function insertAtCaret(snippet: string) {
    if (!bodyTextarea) {
      bodyMarkdown = `${bodyMarkdown}\n\n${snippet}`;
      return;
    }
    const start = bodyTextarea.selectionStart;
    const end = bodyTextarea.selectionEnd;
    bodyMarkdown =
      bodyMarkdown.slice(0, start) + snippet + bodyMarkdown.slice(end);
    requestAnimationFrame(() => {
      if (!bodyTextarea) return;
      bodyTextarea.focus();
      const nextPos = start + snippet.length;
      bodyTextarea.setSelectionRange(nextPos, nextPos);
    });
  }

  function wrapSelection(prefix: string, suffix: string, fallback: string) {
    if (!bodyTextarea) return;
    const start = bodyTextarea.selectionStart;
    const end = bodyTextarea.selectionEnd;
    const selected = bodyMarkdown.slice(start, end) || fallback;
    const replacement = `${prefix}${selected}${suffix}`;
    bodyMarkdown =
      bodyMarkdown.slice(0, start) + replacement + bodyMarkdown.slice(end);
    requestAnimationFrame(() => {
      if (!bodyTextarea) return;
      bodyTextarea.focus();
      bodyTextarea.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  }

  async function handleCoverUpload(file: File) {
    if (uploadingCover) return;
    if (file.type.startsWith('video/')) {
      error = 'Use an image or GIF for the cover photo. Videos go inside the story body.';
      return;
    }
    uploadingCover = true;
    error = '';
    try {
      const uploaded = await uploadImageFile(file);
      media = [uploaded, ...media];
      coverImage = uploaded.url;
      coverManuallySelected = true;
      if (!coverAlt.trim()) coverAlt = uploaded.originalName.replace(/\.[^.]+$/, '');
      flashMessage('Cover image uploaded.');
    } catch (err) {
      error = err instanceof Error ? err.message : 'Cover upload failed.';
    } finally {
      uploadingCover = false;
    }
  }

  async function handleBodyUploads(files: FileList | File[]) {
    if (uploadingBody) return;
    const all = Array.from(files);
    const list = all.filter(
      (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
    );
    const skippedCount = all.length - list.length;
    if (list.length === 0) {
      error = 'Unsupported file type. Drop JPEG, PNG, GIF, WebP, AVIF, MP4, or WebM files.';
      return;
    }

    uploadingBody = true;
    error = '';
    const snippets: string[] = [];
    const failures: string[] = [];
    try {
      for (const file of list) {
        try {
          const uploaded = await uploadMediaFile(file);
          media = [uploaded, ...media];
          const alt = sanitizeMarkdownAlt(uploaded.originalName);
          snippets.push(
            `![${alt || (uploaded.kind === 'video' ? 'Demo video' : 'Image')}](${uploaded.url})`
          );
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'Upload failed';
          failures.push(`${file.name || 'file'}: ${reason}`);
        }
      }
      if (snippets.length > 0) {
        insertAtCaret(`\n\n${snippets.join('\n\n')}\n\n`);
        flashMessage(
          snippets.length === 1
            ? 'Media inserted into story.'
            : `${snippets.length} files inserted into story.`
        );
      }
      if (failures.length > 0 || skippedCount > 0) {
        const parts: string[] = [];
        if (failures.length > 0) parts.push(`Failed: ${failures.join(' · ')}`);
        if (skippedCount > 0) parts.push(`Skipped ${skippedCount} unsupported file(s).`);
        error = parts.join(' ');
      }
    } finally {
      uploadingBody = false;
    }
  }

  function onBodyPaste(event: ClipboardEvent) {
    const file = extractClipboardImage(event, { allowVideo: true });
    if (!file) return;
    event.preventDefault();
    void handleBodyUploads([file]);
  }

  function onBodyDrop(event: DragEvent) {
    const files = event.dataTransfer?.files;
    if (!files || files.length === 0) return;
    event.preventDefault();
    void handleBodyUploads(files);
  }

  function onCoverPaste(event: ClipboardEvent) {
    const file = extractClipboardImage(event, { allowVideo: false });
    if (!file) return;
    event.preventDefault();
    void handleCoverUpload(file);
  }

  function onCoverDrop(event: DragEvent) {
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    event.preventDefault();
    void handleCoverUpload(file);
  }

  function openLivePostcardPreview() {
    const summary: StorySummary = {
      slug: slug || 'preview',
      title: title || 'Untitled Story',
      titleItalic: titleItalic || undefined,
      fullTitle: titleItalic ? `${title || 'Untitled Story'} ${titleItalic}` : title || 'Untitled Story',
      topic,
      publishedAt,
      formattedDate: formatPreviewDate(publishDate),
      formattedDateTime: `${formatPreviewDate(publishDate)} · ${publishTime}`,
      readTime,
      excerpt,
      coverImage,
      coverAlt: coverAlt || title || 'Cover image',
      featured,
      featuredOrder: featured ? featuredOrder : undefined,
      postcard: {
        location: postcardLocation || 'Elsewhere',
        stampLabel: (postcardStampLabel || 'SARNE').toUpperCase().slice(0, 14),
        stampPalette: postcardStampPalette,
        greeting: postcardGreeting || 'Dear reader,',
        note: postcardNote || 'A quiet note.',
        signature: postcardSignature || '— Sarne',
      },
    };
    openPostcard(summary);
  }

  function selectFromLibrary(url: string, label?: string) {
    if (libraryTarget === 'cover') {
      coverImage = url;
      coverManuallySelected = true;
    } else {
      const cleaned = sanitizeMarkdownAlt(label || url.split('/').pop() || '');
      const alt = cleaned || (isVideoUrl(url) ? 'Demo video' : 'Image');
      insertAtCaret(`\n\n![${alt}](${url})\n\n`);
    }
    libraryOpen = false;
  }

  function handlePreviewClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null;
    if (target?.closest('[data-open-postcard]')) {
      event.preventDefault();
      openLivePostcardPreview();
    }
  }

  $effect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void saveStory();
      } else if (event.key === 'Escape' && libraryOpen) {
        libraryOpen = false;
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isDirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  });
</script>

<div class="min-h-[100dvh] flex flex-col">
  <!-- Editor Toolbar (sticky only on desktop so it never hides behind mobile AdminLayout bar) -->
  <div class="lg:sticky lg:top-0 z-20 bg-[#FDFDFC]/95 backdrop-blur-md border-b border-[#E7E5E4]">
    <div class="max-w-[1160px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <a
          href="/admin"
          class="text-[13px] font-medium text-[#68686E] hover:text-[#18181B] transition-colors shrink-0"
        >
          ← Stories
        </a>
        <span class="hidden sm:inline text-[#E7E5E4]">|</span>
        <span class="hidden sm:inline text-[12px] text-[#68686E] tabular-nums truncate">
          {wordCount} words · {readTime}
        </span>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <div class="hidden sm:flex items-center rounded-full border border-[#E7E5E4] bg-[#FFFFFF] p-0.5">
          <button
            type="button"
            onclick={() => (mode = 'write')}
            class={`h-8 px-3.5 rounded-full text-[12px] font-medium cursor-pointer transition-colors ${
              mode === 'write' ? 'bg-[#18181B] text-[#FDFDFC]' : 'text-[#68686E] hover:text-[#18181B]'
            }`}
          >
            Write
          </button>
          <button
            type="button"
            onclick={switchToPreview}
            class={`h-8 px-3.5 rounded-full text-[12px] font-medium cursor-pointer transition-colors ${
              mode === 'preview' ? 'bg-[#18181B] text-[#FDFDFC]' : 'text-[#68686E] hover:text-[#18181B]'
            }`}
          >
            Preview
          </button>
        </div>

        <select
          bind:value={status}
          aria-label="Story status"
          class="h-9 px-3 py-0 leading-none rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[12px] font-medium text-[#18181B] focus:outline-none focus:border-[#18181B]"
        >
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </select>

        {#if storyId && savedSlug}
          <a
            href={`/stories/${savedSlug}${savedStatus === 'draft' ? '?preview=1' : ''}`}
            target="_blank"
            rel="noopener"
            class="hidden md:inline-flex items-center h-9 px-3.5 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[12px] font-medium text-[#18181B] hover:border-[#18181B]"
          >
            {savedStatus === 'draft' ? 'Open draft ↗' : 'Live ↗'}
          </a>
        {/if}

        <button
          type="button"
          disabled={saving}
          onclick={() => saveStory()}
          class="h-9 px-4 rounded-full bg-[#18181B] text-[#FDFDFC] text-[13px] font-medium hover:opacity-88 transition-opacity cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving...' : status === 'published' ? 'Save & Publish' : 'Save draft'}
        </button>
      </div>
    </div>

    <!-- Mobile write/preview tabs -->
    <div class="sm:hidden px-4 pb-2.5 flex items-center gap-2">
      <button
        type="button"
        onclick={() => (mode = 'write')}
        class={`h-8 px-3.5 rounded-full text-[12px] font-medium cursor-pointer ${
          mode === 'write' ? 'bg-[#18181B] text-[#FDFDFC]' : 'border border-[#E7E5E4] bg-[#FFFFFF] text-[#68686E]'
        }`}
      >
        Write
      </button>
      <button
        type="button"
        onclick={switchToPreview}
        class={`h-8 px-3.5 rounded-full text-[12px] font-medium cursor-pointer ${
          mode === 'preview' ? 'bg-[#18181B] text-[#FDFDFC]' : 'border border-[#E7E5E4] bg-[#FFFFFF] text-[#68686E]'
        }`}
      >
        Preview
      </button>
      <span class="text-[12px] text-[#68686E] tabular-nums ml-auto">{readTime}</span>
    </div>
  </div>

  <!-- Status notifications -->
  <div class="max-w-[1160px] w-full mx-auto px-5 sm:px-8 pt-4">
    {#if error}
      <div role="alert" class="rounded-xl border border-[#C5543E]/35 bg-[#C5543E]/6 px-4 py-2.5 text-[13px] text-[#8F3524]">
        {error}
      </div>
    {/if}
    {#if message}
      <div class="rounded-xl bg-[#18181B] text-[#FDFDFC] px-4 py-2.5 text-[13px] w-fit">
        {message}
      </div>
    {/if}
  </div>

  <!-- Main Editor Grid -->
  <div class="max-w-[1160px] w-full mx-auto px-5 sm:px-8 py-6 grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-10 items-start">
    <!-- Left Column: Write or Preview -->
    <div class="min-w-0">
      {#if mode === 'write'}
        <!-- Title & italic line -->
        <div class="space-y-2 pb-6 border-b border-[#E7E5E4]">
          <input
            type="text"
            bind:value={title}
            oninput={(e) => autoSlug((e.currentTarget as HTMLInputElement).value)}
            placeholder="Story headline..."
            class="w-full bg-transparent font-serif text-[36px] sm:text-[48px] font-normal leading-[1.08] tracking-[-0.03em] text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none"
          />
          <input
            type="text"
            bind:value={titleItalic}
            placeholder="Optional italic second line (used on Hero carousel)"
            class="w-full bg-transparent font-serif italic text-[22px] sm:text-[26px] text-[#52525B] placeholder:text-[#A1A1AA] focus:outline-none"
          />
        </div>

        <!-- Cover Image Drop / Paste Zone -->
        <div
          class="mt-6 rounded-2xl border border-[#E7E5E4] bg-[#FFFFFF] p-4"
          role="region"
          aria-label="Cover image uploader"
          onpaste={onCoverPaste}
          ondragover={(e) => e.preventDefault()}
          ondrop={onCoverDrop}
        >
          <div class="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-center">
            <div class="rounded-xl overflow-hidden bg-[#F5F5F4] aspect-[16/10] border border-[#E7E5E4]">
              <img src={coverImage} alt={coverAlt || 'Cover preview'} class="w-full h-full object-cover" />
            </div>

            <div class="space-y-2.5 min-w-0">
              <p class="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#68686E]">
                Cover Image · Paste (Ctrl+V) or Drop
              </p>
              <div class="flex flex-wrap items-center gap-2">
                <input
                  bind:this={coverFileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  class="hidden"
                  onchange={(e) => {
                    const input = e.currentTarget as HTMLInputElement;
                    const f = input.files?.[0];
                    if (f) void handleCoverUpload(f);
                    input.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingCover}
                  onclick={() => coverFileInput?.click()}
                  class="h-8 px-3.5 rounded-full bg-[#18181B] text-[#FDFDFC] text-[12px] font-medium cursor-pointer disabled:opacity-60"
                >
                  {uploadingCover ? 'Uploading...' : 'Upload image'}
                </button>
                <button
                  type="button"
                  onclick={() => {
                    libraryTarget = 'cover';
                    libraryOpen = true;
                  }}
                  class="h-8 px-3.5 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[12px] font-medium text-[#18181B] hover:border-[#18181B] cursor-pointer"
                >
                  Choose from library
                </button>
              </div>
              <input
                type="text"
                bind:value={coverAlt}
                placeholder="Alt text describing the cover image..."
                class="w-full h-9 px-3 rounded-lg border border-[#E7E5E4] bg-[#FDFDFC] text-[13px] text-[#18181B] placeholder:text-[#68686E] focus:outline-none focus:border-[#18181B]"
              />
            </div>
          </div>
        </div>

        <!-- Excerpt -->
        <div class="mt-6">
          <label for="story-excerpt" class="block text-[12px] font-semibold uppercase tracking-[0.1em] text-[#68686E] mb-2">
            Excerpt
          </label>
          <textarea
            id="story-excerpt"
            rows="2"
            bind:value={excerpt}
            placeholder="Two quiet sentences shown on the homepage feed and search results..."
            class="w-full px-4 py-3 rounded-xl border border-[#E7E5E4] bg-[#FFFFFF] text-[15px] leading-relaxed text-[#18181B] placeholder:text-[#68686E] focus:outline-none focus:border-[#18181B] resize-y"
          ></textarea>
        </div>

        <!-- Markdown Composer Toolbar -->
        <div class="mt-7 border border-[#E7E5E4] rounded-2xl bg-[#FFFFFF] overflow-hidden">
          <div class="px-3 py-2 border-b border-[#E7E5E4] flex flex-wrap items-center gap-1 bg-[#FDFDFC]">
            <button
              type="button"
              onclick={() => insertAtCaret('\n\n## Section Title\n\n')}
              class="h-8 px-2.5 rounded-lg text-[12px] font-medium text-[#18181B] hover:bg-[#F5F5F4] cursor-pointer"
            >
              H2
            </button>
            <button
              type="button"
              onclick={() => wrapSelection('**', '**', 'bold')}
              class="h-8 px-2.5 rounded-lg text-[12px] font-semibold text-[#18181B] hover:bg-[#F5F5F4] cursor-pointer"
            >
              B
            </button>
            <button
              type="button"
              onclick={() => wrapSelection('*', '*', 'italic')}
              class="h-8 px-2.5 rounded-lg text-[12px] italic font-serif text-[#18181B] hover:bg-[#F5F5F4] cursor-pointer"
            >
              I
            </button>
            <button
              type="button"
              onclick={() => insertAtCaret('\n\n> Pull quote...\n\n')}
              class="h-8 px-2.5 rounded-lg text-[12px] text-[#18181B] hover:bg-[#F5F5F4] cursor-pointer"
            >
              Quote
            </button>
            <button
              type="button"
              onclick={() => wrapSelection('[', '](https://)', 'link text')}
              class="h-8 px-2.5 rounded-lg text-[12px] text-[#18181B] hover:bg-[#F5F5F4] cursor-pointer"
            >
              Link
            </button>
            <span class="w-px h-5 bg-[#E7E5E4] mx-1"></span>
            <input
              bind:this={bodyFileInput}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm"
              class="hidden"
              onchange={(e) => {
                const input = e.currentTarget as HTMLInputElement;
                if (input.files?.length) void handleBodyUploads(input.files);
                input.value = '';
              }}
            />
            <button
              type="button"
              disabled={uploadingBody}
              onclick={() => bodyFileInput?.click()}
              class="h-8 px-2.5 rounded-lg text-[12px] font-medium text-[#18181B] hover:bg-[#F5F5F4] cursor-pointer disabled:opacity-50"
            >
              {uploadingBody ? 'Uploading...' : '+ Media'}
            </button>
            <button
              type="button"
              onclick={() => {
                libraryTarget = 'body';
                libraryOpen = true;
              }}
              class="h-8 px-2.5 rounded-lg text-[12px] text-[#68686E] hover:text-[#18181B] hover:bg-[#F5F5F4] cursor-pointer"
            >
              Library
            </button>
            <button
              type="button"
              onclick={() => insertAtCaret('\n\n[postcard]\n\n')}
              class="h-8 px-2.5 rounded-lg text-[12px] font-medium text-[#1E2E42] bg-[#FCF8F0] border border-[#E7E5E4] hover:border-[#18181B] cursor-pointer ml-auto"
            >
              + Postcard block
            </button>
          </div>

          <textarea
            bind:this={bodyTextarea}
            bind:value={bodyMarkdown}
            onpaste={onBodyPaste}
            ondragover={(e) => e.preventDefault()}
            ondrop={onBodyDrop}
            rows="18"
            placeholder="Write your story in Markdown... Paste images or drop screenshots, GIFs, and MP4/WebM videos straight in."
            class="w-full px-5 sm:px-6 py-5 font-serif text-[19px] leading-[1.72] text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none resize-y bg-[#FFFFFF]"
          ></textarea>
        </div>
      {:else}
        <!-- Live Preview Mode -->
        <div class="rounded-2xl border border-[#E7E5E4] bg-[#FFFFFF] px-6 sm:px-10 py-10">
          <div class="text-center max-w-[700px] mx-auto">
            <p class="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#18181B]">{topic}</p>
            <h1 class="mt-3 font-serif text-[38px] sm:text-[50px] font-normal leading-[1.06] tracking-[-0.03em] text-[#18181B]">
              {title || 'Untitled Story'}
              {#if titleItalic}
                <span class="block italic">{titleItalic}</span>
              {/if}
            </h1>
            <p class="mt-4 text-[14px] text-[#68686E]">{formatPreviewDate(publishDate)} · {publishTime} · {readTime}</p>
          </div>

          <div class="mt-8 rounded-xl overflow-hidden bg-[#F5F5F4] aspect-[16/10] max-w-[780px] mx-auto">
            <img src={coverImage} alt={coverAlt || 'Cover'} class="w-full h-full object-cover" />
          </div>

          <div
            class="max-w-[640px] mx-auto mt-10 editorial-prose"
            role="presentation"
            onclick={handlePreviewClick}
          >
            {#if previewLoading}
              <p class="text-[#68686E] font-sans text-[14px]">Rendering sanitized preview...</p>
            {:else}
              {@html previewHtml}
            {/if}
          </div>
        </div>
      {/if}
    </div>

    <!-- Right Column: Metadata + Postcard Studio -->
    <aside class="space-y-6">
      <!-- Publishing Details -->
      <section class="rounded-2xl border border-[#E7E5E4] bg-[#FFFFFF] p-5 space-y-4">
        <h2 class="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#68686E]">
          Details
        </h2>

        <div>
          <label for="meta-slug" class="block text-[12px] font-medium text-[#18181B] mb-1">URL Slug</label>
          <input
            id="meta-slug"
            type="text"
            bind:value={slug}
            oninput={() => (slugManuallyEdited = true)}
            placeholder="my-story-slug"
            class="w-full h-9 px-3 rounded-lg border border-[#E7E5E4] bg-[#FDFDFC] text-[13px] text-[#18181B] focus:outline-none focus:border-[#18181B]"
          />
        </div>

        <div>
          <label for="meta-topic" class="block text-[12px] font-medium text-[#18181B] mb-1">Topic</label>
          <select
            id="meta-topic"
            bind:value={topic}
            onchange={handleTopicChange}
            class="w-full h-9 px-2.5 rounded-lg border border-[#E7E5E4] bg-[#FDFDFC] text-[13px] text-[#18181B] focus:outline-none focus:border-[#18181B]"
          >
            {#each TOPICS as t}
              <option value={t}>{t}</option>
            {/each}
          </select>
        </div>

        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="text-[12px] font-medium text-[#18181B]">Publish date &amp; time</span>
            <button
              type="button"
              onclick={setPublishedToNow}
              class="text-[11px] font-medium text-[#68686E] hover:text-[#18181B] transition-colors cursor-pointer"
            >
              Set to now
            </button>
          </div>
          <div class="grid grid-cols-[1.25fr_1fr] gap-2.5">
            <input
              id="meta-date"
              type="date"
              aria-label="Publish date"
              bind:value={publishDate}
              class="w-full h-9 px-2.5 rounded-lg border border-[#E7E5E4] bg-[#FDFDFC] text-[13px] text-[#18181B] focus:outline-none focus:border-[#18181B]"
            />
            <input
              id="meta-time"
              type="time"
              aria-label="Publish time"
              bind:value={publishTime}
              class="w-full h-9 px-2.5 rounded-lg border border-[#E7E5E4] bg-[#FDFDFC] text-[13px] text-[#18181B] focus:outline-none focus:border-[#18181B]"
            />
          </div>
          <p class="text-[11px] text-[#68686E]">
            You can backdate posts to any past date and time.
          </p>
        </div>

        <div class="pt-2 border-t border-[#E7E5E4] flex items-center justify-between gap-3">
          <label class="inline-flex items-center gap-2 text-[13px] text-[#18181B] cursor-pointer">
            <input type="checkbox" bind:checked={featured} class="rounded accent-[#18181B]" />
            <span>Featured carousel</span>
          </label>
          {#if featured}
            <input
              type="number"
              min="1"
              max="10"
              bind:value={featuredOrder}
              aria-label="Featured slide order"
              class="w-16 h-8 px-2 rounded-lg border border-[#E7E5E4] bg-[#FDFDFC] text-[13px] text-center tabular-nums"
            />
          {/if}
        </div>
      </section>

      <!-- Live Postcard Studio -->
      <section class="rounded-2xl border border-[#E7E5E4] bg-[#FCF8F0] p-5 space-y-4">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#68686E]">
              Postcard Studio
            </h2>
            <p class="text-[12px] text-[#52525B] mt-0.5">
              Customize the stamp &amp; note for this story.
            </p>
          </div>
          <img
            src={stampPreviewUrl}
            alt="Postage stamp preview"
            class="w-12 rotate-[6deg] drop-shadow-sm shrink-0"
          />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="pc-loc" class="block text-[12px] font-medium text-[#1E2E42] mb-1">Posted from</label>
            <input
              id="pc-loc"
              type="text"
              bind:value={postcardLocation}
              class="w-full h-9 px-3 rounded-lg border border-[#E7E5E4] bg-[#FFFFFF] text-[13px] text-[#18181B] focus:outline-none focus:border-[#18181B]"
            />
          </div>
          <div>
            <label for="pc-label" class="block text-[12px] font-medium text-[#1E2E42] mb-1">Stamp label</label>
            <input
              id="pc-label"
              type="text"
              maxlength="14"
              bind:value={postcardStampLabel}
              class="w-full h-9 px-3 rounded-lg border border-[#E7E5E4] bg-[#FFFFFF] text-[13px] uppercase text-[#18181B] focus:outline-none focus:border-[#18181B]"
            />
          </div>
        </div>

        <div>
          <p class="text-[12px] font-medium text-[#1E2E42] mb-1.5">Stamp artwork</p>
          <div class="grid grid-cols-3 gap-1.5">
            {#each STAMP_PALETTES as pal}
              <button
                type="button"
                onclick={() => (postcardStampPalette = pal)}
                class={`h-8 rounded-lg text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                  postcardStampPalette === pal
                    ? 'bg-[#18181B] text-[#FDFDFC]'
                    : 'bg-[#FFFFFF] text-[#3F3F46] border border-[#E7E5E4] hover:border-[#18181B]'
                }`}
              >
                {pal}
              </button>
            {/each}
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="pc-greet" class="block text-[12px] font-medium text-[#1E2E42] mb-1">Greeting</label>
            <input
              id="pc-greet"
              type="text"
              bind:value={postcardGreeting}
              class="w-full h-9 px-3 rounded-lg border border-[#E7E5E4] bg-[#FFFFFF] text-[13px] text-[#18181B] focus:outline-none focus:border-[#18181B]"
            />
          </div>
          <div>
            <label for="pc-sig" class="block text-[12px] font-medium text-[#1E2E42] mb-1">Signature</label>
            <input
              id="pc-sig"
              type="text"
              bind:value={postcardSignature}
              class="w-full h-9 px-3 rounded-lg border border-[#E7E5E4] bg-[#FFFFFF] text-[13px] text-[#18181B] focus:outline-none focus:border-[#18181B]"
            />
          </div>
        </div>

        <div>
          <label for="pc-note" class="block text-[12px] font-medium text-[#1E2E42] mb-1">Postcard note</label>
          <textarea
            id="pc-note"
            rows="3"
            maxlength="360"
            bind:value={postcardNote}
            class="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FFFFFF] font-serif italic text-[15px] leading-snug text-[#1E2E42] focus:outline-none focus:border-[#18181B]"
          ></textarea>
        </div>

        <button
          type="button"
          onclick={openLivePostcardPreview}
          class="w-full h-10 rounded-full bg-[#18181B] text-[#FDFDFC] text-[13px] font-medium hover:opacity-88 transition-opacity cursor-pointer"
        >
          Preview 3D Postcard
        </button>
      </section>
    </aside>
  </div>
</div>

<!-- Media & Placeholder Library Picker Modal -->
{#if libraryOpen}
  <div class="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Choose image">
    <button
      type="button"
      aria-label="Close library"
      onclick={() => (libraryOpen = false)}
      class="absolute inset-0 bg-[#18181B]/45 backdrop-blur-xs cursor-default"
    ></button>
    <div class="relative z-10 w-full max-w-[720px] max-h-[82vh] rounded-2xl bg-[#FDFDFC] border border-[#E7E5E4] shadow-2xl flex flex-col overflow-hidden">
      <div class="px-5 py-4 border-b border-[#E7E5E4] flex items-center justify-between">
        <h3 class="font-serif text-[24px] text-[#18181B]">
          Select {libraryTarget === 'cover' ? 'cover image' : 'image to insert'}
        </h3>
        <button
          type="button"
          onclick={() => (libraryOpen = false)}
          class="w-9 h-9 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[#18181B] cursor-pointer"
        >
          ×
        </button>
      </div>
      <div class="p-5 overflow-y-auto space-y-6">
        {#if media.filter((m) => libraryTarget === 'body' || m.kind !== 'video').length > 0}
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#68686E] mb-3">Your uploads</p>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {#each media.filter((m) => libraryTarget === 'body' || m.kind !== 'video') as item (item.id)}
                <button
                  type="button"
                  onclick={() => selectFromLibrary(item.url, item.originalName)}
                  class="group text-left rounded-xl overflow-hidden border border-[#E7E5E4] hover:border-[#18181B] transition-colors cursor-pointer bg-[#FFFFFF]"
                >
                  <div class="relative aspect-[16/10] bg-[#18181B]">
                    {#if item.kind === 'video' || isVideoUrl(item.url)}
                      <video src={item.url} muted playsinline preload="metadata" class="w-full h-full object-cover"></video>
                      <span class="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#18181B]/85 text-[#FDFDFC] text-[10px] font-semibold tracking-[0.06em]">VIDEO</span>
                    {:else}
                      <img src={item.url} alt={item.originalName} class="w-full h-full object-cover" />
                      {#if item.kind === 'gif' || isGifUrl(item.url)}
                        <span class="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#18181B]/85 text-[#FDFDFC] text-[10px] font-semibold tracking-[0.06em]">GIF</span>
                      {/if}
                    {/if}
                  </div>
                  <p class="px-2.5 py-1.5 text-[11px] text-[#68686E] truncate">{item.originalName}</p>
                </button>
              {/each}
            </div>
          </div>
        {/if}

        {#if libraryTarget === 'body'}
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#68686E] mb-3">Project videos</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {#each PROJECT_VIDEOS as url}
                <button
                  type="button"
                  onclick={() => selectFromLibrary(url, url.split('/').pop())}
                  class="text-left rounded-xl overflow-hidden border border-[#E7E5E4] hover:border-[#18181B] transition-colors cursor-pointer bg-[#FFFFFF]"
                >
                  <div class="relative aspect-[16/10] bg-[#18181B]">
                    <video src={url} muted playsinline preload="metadata" class="w-full h-full object-cover"></video>
                    <span class="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#18181B]/85 text-[#FDFDFC] text-[10px] font-semibold tracking-[0.06em]">VIDEO</span>
                  </div>
                  <p class="px-2.5 py-1.5 text-[11px] text-[#68686E] truncate">{url.split('/').pop()}</p>
                </button>
              {/each}
            </div>
          </div>
        {/if}

        <div>
          <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#68686E] mb-3">Project screenshots</p>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {#each PROJECT_COVERS as url}
              <button
                type="button"
                onclick={() => selectFromLibrary(url)}
                class="rounded-xl overflow-hidden border border-[#E7E5E4] hover:border-[#18181B] transition-colors cursor-pointer bg-[#FFFFFF]"
              >
                <img src={url} alt={url} class="w-full aspect-[16/10] object-cover" />
              </button>
            {/each}
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
