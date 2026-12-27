import crypto from 'node:crypto';
import { Marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function isSafeMediaSrc(src: string): boolean {
  if (!src || /[\s\\]|[\u0000-\u001f]/.test(src)) return false;
  return (src.startsWith('/') && !src.startsWith('//')) || /^https?:\/\//i.test(src);
}

function isVideoSrc(src: string): boolean {
  const pathOnly = src.split(/[?#]/, 1)[0]?.toLowerCase() || '';
  return pathOnly.endsWith('.mp4') || pathOnly.endsWith('.webm');
}

function replacePostcardTokensOutsideCodeFences(markdown: string, token: string): string {
  const lines = (markdown || '').split(/\r?\n/);
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;

  return lines
    .map((line) => {
      const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
      if (fenceMatch) {
        const marker = fenceMatch[1];
        if (!inFence) {
          inFence = true;
          fenceChar = marker[0];
          fenceLen = marker.length;
        } else if (marker[0] === fenceChar && marker.length >= fenceLen && /^\s*(`{3,}|~{3,})\s*$/.test(line)) {
          inFence = false;
          fenceChar = '';
          fenceLen = 0;
        }
        return line;
      }

      if (!inFence && /^\s*\[postcard\]\s*$/i.test(line)) {
        return `\n${token}\n`;
      }
      return line;
    })
    .join('\n');
}

function buildPostcardCalloutHtml(location?: string): string {
  const loc = escapeHtml(location || 'This story');
  return `<div class="my-10 rounded-2xl bg-[#FCF8F0] border border-[#E7E5E4] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 not-prose" data-postcard-callout>
  <div>
    <p class="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#68686E]">Sarne Postcard · ${loc}</p>
    <p class="font-serif italic text-[20px] leading-snug text-[#1E2E42] mt-1">Open the keepsake postcard from this story.</p>
  </div>
  <button type="button" data-open-postcard class="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#18181B] text-[#FDFDFC] px-5 h-10 font-sans text-[13px] font-medium hover:opacity-88 transition-opacity cursor-pointer w-fit">View &amp; download ↗</button>
</div>`;
}

const ALLOWED_PRELOAD_VALUES = new Set(['none', 'metadata', 'auto']);

export function renderSafeMarkdown(markdown: string, postcardLocation?: string): string {
  // Use a cryptographically random per-render token so author input can never spoof or break attributes.
  const token = `SARNE_PC_${crypto.randomBytes(16).toString('hex')}`;
  const prepared = replacePostcardTokensOutsideCodeFences(markdown || '', token);

  // Convert Markdown video links inside marked's image renderer so fenced/inline code blocks are untouched.
  const markedInstance = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      image({ href, title, text }) {
        const rawHref = (href || '').trim();
        const alt = (text || '').trim();
        if (isVideoSrc(rawHref) && isSafeMediaSrc(rawHref)) {
          const safeSrc = escapeHtml(rawHref);
          const caption = alt || (title || '').trim();
          const captionHtml = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : '';
          return `<figure class="editorial-media"><video src="${safeSrc}" controls playsinline preload="metadata"></video>${captionHtml}</figure>`;
        }
        const safeSrc = isSafeMediaSrc(rawHref) ? escapeHtml(rawHref) : '';
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
        return `<img src="${safeSrc}" alt="${escapeHtml(alt)}"${titleAttr} loading="lazy" />`;
      },
    },
  });

  const rawHtml = markedInstance.parse(prepared, { async: false }) as string;

  const clean = sanitizeHtml(rawHtml, {
    allowedTags: [
      'h2',
      'h3',
      'h4',
      'p',
      'br',
      'hr',
      'blockquote',
      'ul',
      'ol',
      'li',
      'strong',
      'em',
      'del',
      'code',
      'pre',
      'a',
      'img',
      'video',
      'source',
      'figure',
      'figcaption',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'loading'],
      video: ['src', 'controls', 'playsinline', 'muted', 'loop', 'preload', 'poster'],
      source: ['src', 'type'],
      figure: ['class'],
      code: ['class'],
    },
    allowedClasses: {
      figure: ['editorial-media'],
      code: [/^language-[a-z0-9-]+$/i],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      img: ['http', 'https'],
      video: ['http', 'https'],
      source: ['http', 'https'],
    },
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href || '';
        const isExternal = /^https?:\/\//i.test(href);
        const wantsBlank = attribs.target === '_blank' || isExternal;
        const rel = isExternal
          ? 'noopener noreferrer nofollow'
          : wantsBlank
            ? 'noopener noreferrer'
            : attribs.rel;
        return {
          tagName,
          attribs: {
            ...attribs,
            ...(wantsBlank ? { target: '_blank' } : {}),
            ...(rel ? { rel } : {}),
          },
        };
      },
      img: (tagName, attribs) => {
        const src = attribs.src || '';
        const safeSrc = isSafeMediaSrc(src) ? src : '';
        return {
          tagName,
          attribs: {
            src: safeSrc,
            alt: attribs.alt || '',
            ...(attribs.title ? { title: attribs.title } : {}),
            loading: 'lazy',
          },
        };
      },
      video: (tagName, attribs) => {
        const src = attribs.src || '';
        const safeSrc = src && isSafeMediaSrc(src) ? src : '';
        const preloadRaw = (attribs.preload || 'metadata').toLowerCase();
        const preload = ALLOWED_PRELOAD_VALUES.has(preloadRaw) ? preloadRaw : 'metadata';
        return {
          tagName,
          attribs: {
            ...(safeSrc ? { src: safeSrc } : {}),
            controls: 'controls',
            playsinline: 'playsinline',
            preload,
            ...(attribs.muted !== undefined ? { muted: 'muted' } : {}),
            ...(attribs.loop !== undefined ? { loop: 'loop' } : {}),
            ...(attribs.poster && isSafeMediaSrc(attribs.poster) ? { poster: attribs.poster } : {}),
          },
        };
      },
      source: (tagName, attribs) => {
        const src = attribs.src || '';
        const safeSrc = src && isSafeMediaSrc(src) ? src : '';
        return {
          tagName,
          attribs: {
            ...(safeSrc ? { src: safeSrc } : {}),
            ...(attribs.type ? { type: attribs.type } : {}),
          },
        };
      },
    },
  });

  // Expand only standalone <p>token</p> paragraphs post-sanitization using a callback replacer.
  return clean.replace(new RegExp(`<p>\\s*${token}\\s*</p>`, 'g'), () =>
    buildPostcardCalloutHtml(postcardLocation)
  );
}
