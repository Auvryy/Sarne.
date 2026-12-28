import crypto from 'node:crypto';
import { Marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

interface LinkCalloutSpec {
  label: string;
  url: string;
  eyebrow?: string;
  text?: string;
}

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

function isSafeLinkUrl(href: string): boolean {
  if (!href || /[\s\\]|[\u0000-\u001f]/.test(href)) return false;
  if (href.startsWith('/')) {
    return !href.startsWith('//') && !href.startsWith('/\\');
  }
  try {
    const parsed = new URL(href);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isVideoSrc(src: string): boolean {
  const pathOnly = src.split(/[?#]/, 1)[0]?.toLowerCase() || '';
  return pathOnly.endsWith('.mp4') || pathOnly.endsWith('.webm');
}

function parseButtonShortcode(attrText: string): LinkCalloutSpec | null {
  const attrs: Record<string, string> = Object.create(null);
  const attrRegex = /([a-z]+)\s*=\s*"([^"]*)"/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(attrText)) !== null) {
    const gap = attrText.slice(lastIndex, match.index);
    if (gap.trim().length > 0) return null;
    attrs[match[1].toLowerCase()] = match[2];
    lastIndex = attrRegex.lastIndex;
  }

  if (attrText.slice(lastIndex).trim().length > 0) return null;

  const label = (attrs.label || '').trim().slice(0, 80);
  const url = (attrs.url || '').trim().slice(0, 400);
  if (!label || !url || !isSafeLinkUrl(url)) return null;

  const eyebrow = (attrs.eyebrow || '').trim().slice(0, 60) || undefined;
  const text = (attrs.text || '').trim().slice(0, 200) || undefined;
  return { label, url, eyebrow, text };
}

function prepareShortcodesOutsideCodeFences(markdown: string): {
  prepared: string;
  buttons: Map<string, LinkCalloutSpec>;
} {
  const prefix = `SARNE_BTN_${crypto.randomBytes(16).toString('hex')}`;
  const buttons = new Map<string, LinkCalloutSpec>();
  const lines = (markdown || '').split(/\r?\n/);
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let counter = 0;

  const out = lines.map((line) => {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
      } else if (
        marker[0] === fenceChar &&
        marker.length >= fenceLen &&
        /^\s*(`{3,}|~{3,})\s*$/.test(line)
      ) {
        inFence = false;
        fenceChar = '';
        fenceLen = 0;
      }
      return line;
    }

    if (inFence) return line;

    if (/^\s*\[postcard\]\s*$/i.test(line)) {
      return '';
    }

    const buttonMatch = line.match(/^\s*\[button\s+([^\]]+)\]\s*$/i);
    if (buttonMatch) {
      const parsed = parseButtonShortcode(buttonMatch[1]);
      if (!parsed) return '';
      const token = `${prefix}_${counter}`;
      counter += 1;
      buttons.set(token, parsed);
      return `\n${token}\n`;
    }

    return line;
  });

  return { prepared: out.join('\n'), buttons };
}

function buildLinkCalloutHtml(spec: LinkCalloutSpec): string {
  const isExternal = /^https?:\/\//i.test(spec.url);
  const safeUrl = escapeHtml(spec.url);
  const safeLabel = escapeHtml(spec.label);
  const extAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
  const arrow = isExternal ? ' ↗' : ' →';
  const hasCard = Boolean(spec.eyebrow || spec.text);
  const widthClass = hasCard ? 'w-full sm:w-fit justify-center' : 'w-fit';
  const buttonHtml = `<a href="${safeUrl}"${extAttrs} class="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#18181B] text-[#FDFDFC] px-5 min-h-11 py-2 font-sans text-[14px] sm:text-[13px] font-medium hover:opacity-88 transition-opacity ${widthClass}">${safeLabel}${arrow}</a>`;

  if (!hasCard) {
    return `<div class="my-7 not-prose" data-link-callout>\n  ${buttonHtml}\n</div>`;
  }

  const eyebrowHtml = spec.eyebrow
    ? `<p class="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#68686E]">${escapeHtml(spec.eyebrow)}</p>`
    : '';
  const textHtml = spec.text
    ? `<p class="font-serif italic text-[19px] sm:text-[20px] leading-snug text-[#1E2E42] break-words${spec.eyebrow ? ' mt-1' : ''}">${escapeHtml(spec.text)}</p>`
    : '';

  return `<div class="my-9 sm:my-10 rounded-2xl bg-[#FCF8F0] border border-[#E7E5E4] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 not-prose" data-link-callout>
  <div class="min-w-0">
    ${eyebrowHtml}
    ${textHtml}
  </div>
  ${buttonHtml}
</div>`;
}

const ALLOWED_PRELOAD_VALUES = new Set(['none', 'metadata', 'auto']);

export function renderSafeMarkdown(markdown: string): string {
  const { prepared, buttons } = prepareShortcodesOutsideCodeFences(markdown || '');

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

  let clean = sanitizeHtml(rawHtml, {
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

  for (const [token, spec] of buttons) {
    clean = clean.replace(new RegExp(`<p>\\s*${token}\\s*</p>`, 'g'), () =>
      buildLinkCalloutHtml(spec)
    );
  }

  return clean;
}
