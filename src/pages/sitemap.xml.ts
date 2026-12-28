import type { APIRoute } from 'astro';
import { TOPICS, topicToSlug } from '../config/site';
import { resolvePublicOrigin } from '../lib/server/security';
import { listPublishedSummaries } from '../lib/server/storiesRepo';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export const GET: APIRoute = ({ request, url }) => {
  const origin = resolvePublicOrigin(request, url.origin);
  const stories = listPublishedSummaries();

  const staticPaths = ['/', '/topics', '/about', ...TOPICS.map((t) => `/topics/${topicToSlug(t)}`)];

  const entries: string[] = [
    ...staticPaths.map((p) => `  <url>\n    <loc>${escapeXml(`${origin}${p}`)}</loc>\n  </url>`),
    ...stories.map((story) => {
      const lastmod = story.publishedAt.slice(0, 10);
      return [
        '  <url>',
        `    <loc>${escapeXml(`${origin}/stories/${story.slug}`)}</loc>`,
        `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
        '  </url>',
      ].join('\n');
    }),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
