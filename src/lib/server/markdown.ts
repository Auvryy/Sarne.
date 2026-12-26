import { marked } from 'marked';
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
  return (src.startsWith('/') && !src.startsWith('//')) || /^https?:\/\//i.test(src);
}

function isVideoSrc(src: string): boolean {
  return /\.(mp4|webm)(\?.*)?$/i.test(src);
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

export function renderSafeMarkdown(markdown: string, postcardLocation?: string): string {
  // Replace standalone [postcard] lines with a placeholder token before marked parsing
  const TOKEN = 'SARNE_POSTCARD_CALLOUT_SLOT';
  let prepared = (markdown || '').replace(/^\s*\[postcard\]\s*$/gim, `\n\n${TOKEN}\n\n`);

  // Convert Markdown image syntax pointing to .mp4 / .webm into clean responsive HTML5 video figures
  prepared = prepared.replace(
    /!\[([^\]]*)\]\(([^)\s]+)\)/g,
    (full, altRaw: string, srcRaw: string) => {
      if (!isVideoSrc(srcRaw) || !isSafeMediaSrc(srcRaw)) return full;
      const safeSrc = escapeHtml(srcRaw);
      const caption = altRaw.trim();
      const captionHtml = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : '';
      return `\n\n<figure class="editorial-media"><video src="${safeSrc}" controls playsinline preload="metadata"></video>${captionHtml}</figure>\n\n`;
    }
  );

  const rawHtml = marked.parse(prepared, {
    async: false,
    gfm: true,
    breaks: false,
  }) as string;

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
      video: ['src', 'controls', 'playsinline', 'muted', 'loop', 'preload', 'poster', 'class'],
      source: ['src', 'type'],
      figure: ['class'],
      code: ['class'],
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
        return {
          tagName,
          attribs: {
            ...attribs,
            ...(isExternal ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {}),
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
        return {
          tagName,
          attribs: {
            ...(safeSrc ? { src: safeSrc } : {}),
            controls: 'controls',
            playsinline: 'playsinline',
            preload: attribs.preload || 'metadata',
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

  // Expand safe postcard callout widget after HTML sanitization so its button/styles remain exact
  return clean.replace(
    new RegExp(`<p>\\s*${TOKEN}\\s*</p>|${TOKEN}`, 'g'),
    buildPostcardCalloutHtml(postcardLocation)
  );
}
