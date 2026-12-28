import { listPublishedSkillSitemapEntries } from '@aigameskills/db';
import type { WorkerRuntimeBindings } from './env-config.ts';
import { getCanonicalSiteOrigin } from './seo-middleware.ts';

const CORE_SITEMAP_PATHS = ['/', '/skills', '/pricing', '/community'] as const;
const INDEXNOW_KEY_PATTERN = /^[a-zA-Z0-9-]{8,128}$/;

export function handleIndexNowKey(
  pathname: string,
  env: Pick<WorkerRuntimeBindings, 'INDEXNOW_KEY'>,
): Response | null {
  const key = env.INDEXNOW_KEY?.trim();
  if (!key || !INDEXNOW_KEY_PATTERN.test(key)) {
    return null;
  }
  if (pathname !== `/${key}.txt`) {
    return null;
  }
  return new Response(key, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function buildLocalizedUrl(origin: string, locale: 'en' | 'zh', path: string): string {
  if (locale === 'en') {
    return `${origin}${path}`;
  }
  return path === '/' ? `${origin}/zh` : `${origin}/zh${path}`;
}

function formatIsoDate(timestampMs: number): string {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
}

function buildBilingualUrlEntries(
  origin: string,
  normalizedPath: string,
  lastmod?: string,
): string[] {
  const enUrl = escapeXml(buildLocalizedUrl(origin, 'en', normalizedPath));
  const zhUrl = escapeXml(buildLocalizedUrl(origin, 'zh', normalizedPath));
  const alternateLinks = [
    `    <xhtml:link rel="alternate" hreflang="en" href="${enUrl}" />`,
    `    <xhtml:link rel="alternate" hreflang="zh-CN" href="${zhUrl}" />`,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${enUrl}" />`,
  ];
  const lastmodLine = lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : [];

  return [
    ['  <url>', `    <loc>${enUrl}</loc>`, ...lastmodLine, ...alternateLinks, '  </url>'].join(
      '\n',
    ),
    ['  <url>', `    <loc>${zhUrl}</loc>`, ...lastmodLine, ...alternateLinks, '  </url>'].join(
      '\n',
    ),
  ];
}

export function handleRobotsTxt(env: Pick<WorkerRuntimeBindings, 'SITE_URL'>): Response {
  const origin = getCanonicalSiteOrigin(env);
  const body = [
    'User-agent: *',
    'Content-Signal: search=yes, ai-input=yes, ai-train=no',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /dashboard',
    'Disallow: /zh/dashboard',
    'Disallow: /api/admin/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

export async function handleSitemapXml(
  env: Pick<WorkerRuntimeBindings, 'DB' | 'SITE_URL'>,
): Promise<Response> {
  const origin = getCanonicalSiteOrigin(env);
  const skills = await listPublishedSkillSitemapEntries(env.DB);
  const urlEntries: string[] = [];

  for (const path of CORE_SITEMAP_PATHS) {
    urlEntries.push(...buildBilingualUrlEntries(origin, path));
  }

  for (const skill of skills) {
    urlEntries.push(
      ...buildBilingualUrlEntries(origin, `/skills/${skill.slug}`, formatIsoDate(skill.updatedAt)),
    );
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urlEntries,
    '</urlset>',
    '',
  ].join('\n');

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
}
