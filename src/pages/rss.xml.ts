import type { APIRoute } from 'astro';
import { resolvePublicOrigin } from '../lib/server/security';
import { getSiteSettings } from '../lib/server/settingsRepo';
import { listPublishedSummaries } from '../lib/server/storiesRepo';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function toRssDate(publishedAt: string): string {
  const hasZone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(publishedAt);
  const parsed = new Date(hasZone ? publishedAt : `${publishedAt}:00+08:00`);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toUTCString();
  }
  return parsed.toUTCString();
}

export const GET: APIRoute = ({ request, url }) => {
  const origin = resolvePublicOrigin(request, url.origin);
  const settings = getSiteSettings();
  const stories = listPublishedSummaries();

  const items = stories.map((story) => {
    const link = `${origin}/stories/${story.slug}`;
    return [
      '    <item>',
      `      <title>${escapeXml(story.fullTitle)}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `      <pubDate>${escapeXml(toRssDate(story.publishedAt))}</pubDate>`,
      `      <category>${escapeXml(story.topic)}</category>`,
      `      <description>${escapeXml(story.excerpt)}</description>`,
      '    </item>',
    ].join('\n');
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(settings.siteName)}</title>`,
    `    <link>${escapeXml(origin)}</link>`,
    `    <description>${escapeXml(settings.description)}</description>`,
    '    <language>en-us</language>',
    `    <atom:link href="${escapeXml(`${origin}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
