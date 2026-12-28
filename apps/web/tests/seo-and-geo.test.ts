import { readFileSync } from 'node:fs';
import { listSkillSummaries, SEED_SKILLS, seedDatabase } from '@aigameskills/db';
import { describe, expect, it } from 'vitest';
import { createInMemoryD1 } from '../../../packages/db/tests/d1-mock.ts';
import { buildIndexNowPayload, resolveIndexNowKey } from '../../../scripts/seo-indexnow.ts';
import { SPRITE_ICON_NAMES } from '../src/components/storefront/SpriteIcon.tsx';
import {
  buildHomeJsonLd,
  buildPageSeoHead,
  buildSkillDetailJsonLd,
  buildSkillSeoCopy,
  buildSkillsCatalogJsonLd,
  STATIC_PAGE_SEO,
} from '../src/lib/seo.ts';
import {
  appendVaryAccept,
  handleLlmsFullTxt,
  handleLlmsTxt,
  handleMarkdownNegotiation,
  prefersMarkdown,
} from '../src/server/geo-routes.ts';
import { getCanonicalRedirectResponse } from '../src/server/seo-middleware.ts';
import { handleIndexNowKey, handleRobotsTxt, handleSitemapXml } from '../src/server/seo-routes.ts';

describe('canonical domain, HTTPS, and trailing-slash redirects (#2)', () => {
  const env = { SITE_URL: 'https://aigameskills.com' };

  it('redirects www HTTPS requests to apex with 301', () => {
    const res = getCanonicalRedirectResponse(
      new Request('https://www.aigameskills.com/skills/nb3-pixel-scene-craft'),
      env,
    );
    expect(res?.status).toBe(301);
    expect(res?.headers.get('Location')).toBe(
      'https://aigameskills.com/skills/nb3-pixel-scene-craft',
    );
  });

  it('redirects http apex and http www requests in a single 301 hop while preserving query string', () => {
    const httpApex = getCanonicalRedirectResponse(new Request('http://aigameskills.com/zh'), env);
    expect(httpApex?.status).toBe(301);
    expect(httpApex?.headers.get('Location')).toBe('https://aigameskills.com/zh');

    const httpWww = getCanonicalRedirectResponse(new Request('http://www.aigameskills.com/'), env);
    expect(httpWww?.status).toBe(301);
    expect(httpWww?.headers.get('Location')).toBe('https://aigameskills.com/');

    const combined = getCanonicalRedirectResponse(
      new Request('http://www.aigameskills.com/zh/?q=pixel&category=visuals'),
      env,
    );
    expect(combined?.status).toBe(301);
    expect(combined?.headers.get('Location')).toBe(
      'https://aigameskills.com/zh?q=pixel&category=visuals',
    );
  });

  it('trims trailing slashes with permanent 301 on canonical and localhost GET/HEAD routes', () => {
    const prodSlash = getCanonicalRedirectResponse(
      new Request('https://aigameskills.com/zh/'),
      env,
    );
    expect(prodSlash?.status).toBe(301);
    expect(prodSlash?.headers.get('Location')).toBe('https://aigameskills.com/zh');

    const localSlash = getCanonicalRedirectResponse(new Request('http://localhost:3000/zh/'), env);
    expect(localSlash?.status).toBe(301);
    expect(localSlash?.headers.get('Location')).toBe('http://localhost:3000/zh');
  });

  it('uses 308 for non-GET/HEAD host or protocol redirects to preserve method', () => {
    const postWww = getCanonicalRedirectResponse(
      new Request('http://www.aigameskills.com/api/v1/chat/completions', { method: 'POST' }),
      env,
    );
    expect(postWww?.status).toBe(308);
    expect(postWww?.headers.get('Location')).toBe(
      'https://aigameskills.com/api/v1/chat/completions',
    );
  });

  it('skips redirects for canonical URLs, localhost without trailing slash, OPTIONS, and excluded API prefixes', () => {
    expect(
      getCanonicalRedirectResponse(new Request('https://aigameskills.com/skills'), env),
    ).toBeNull();
    expect(
      getCanonicalRedirectResponse(new Request('http://localhost:3000/skills'), env),
    ).toBeNull();
    expect(getCanonicalRedirectResponse(new Request('http://127.0.0.1:8787/zh'), env)).toBeNull();
    expect(
      getCanonicalRedirectResponse(
        new Request('http://www.aigameskills.com/api/v1/skills', { method: 'OPTIONS' }),
        env,
      ),
    ).toBeNull();
    expect(
      getCanonicalRedirectResponse(new Request('https://aigameskills.com/api/v1/skills/'), env),
    ).toBeNull();
  });
});

describe('robots.txt and multilingual sitemap.xml (#4)', () => {
  it('serves robots.txt with Content-Signal, disallows, and sitemap pointer', async () => {
    const res = handleRobotsTxt({ SITE_URL: 'https://aigameskills.com' });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    const text = await res.text();
    expect(text).toContain('User-agent: *');
    expect(text).toContain('Content-Signal: search=yes, ai-input=yes, ai-train=no');
    expect(text).toContain('Disallow: /admin');
    expect(text).toContain('Disallow: /dashboard');
    expect(text).toContain('Disallow: /zh/dashboard');
    expect(text).toContain('Disallow: /api/admin/');
    expect(text).toContain('Sitemap: https://aigameskills.com/sitemap.xml');
  });

  it('serves dynamic bilingual sitemap.xml with hreflang, lastmod, and excludes draft or private routes', async () => {
    const d1 = createInMemoryD1();
    await seedDatabase(d1);
    await d1.prepare("UPDATE skills SET status = 'draft' WHERE slug = 'gamedev-craft'").run();

    const res = await handleSitemapXml({ DB: d1, SITE_URL: 'https://aigameskills.com' });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=300');

    const xml = await res.text();
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');

    const expectedUrlCount = (4 + SEED_SKILLS.length - 1) * 2;
    const locMatches = xml.match(/<loc>/g) ?? [];
    expect(locMatches).toHaveLength(expectedUrlCount);

    expect(xml).toContain('<loc>https://aigameskills.com/</loc>');
    expect(xml).toContain('<loc>https://aigameskills.com/zh</loc>');
    expect(xml).toContain('<loc>https://aigameskills.com/skills/nb3-pixel-scene-craft</loc>');
    expect(xml).toContain('<loc>https://aigameskills.com/zh/skills/nb3-pixel-scene-craft</loc>');
    expect(xml).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="zh-CN" href="https://aigameskills.com/zh/skills/nb3-pixel-scene-craft" />',
    );
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://aigameskills.com/skills/nb3-pixel-scene-craft" />',
    );
    expect(xml).not.toContain('gamedev-craft');
    expect(xml).not.toContain('/admin');
    expect(xml).not.toContain('/dashboard');
    expect(xml).not.toContain('?category=');
    expect(xml).not.toContain('www.aigameskills.com');
  });
});

describe('bilingual dynamic SEO meta, canonical, hreflang, and OG card (#3)', () => {
  it('builds unique canonical, symmetrical hreflang, and full OG/Twitter tags for EN and ZH routes', () => {
    const enHead = buildPageSeoHead({
      locale: 'en',
      normalizedPath: '/skills',
      title: STATIC_PAGE_SEO.skills.en.title,
      description: STATIC_PAGE_SEO.skills.en.description,
    });
    expect(enHead.links.filter((l) => l.rel === 'canonical')).toEqual([
      { rel: 'canonical', href: 'https://aigameskills.com/skills' },
    ]);
    expect(enHead.links.filter((l) => l.rel === 'alternate')).toEqual([
      { rel: 'alternate', hrefLang: 'en', href: 'https://aigameskills.com/skills' },
      { rel: 'alternate', hrefLang: 'zh-CN', href: 'https://aigameskills.com/zh/skills' },
      { rel: 'alternate', hrefLang: 'x-default', href: 'https://aigameskills.com/skills' },
    ]);
    expect(enHead.meta.find((m) => m.property === 'og:locale')?.content).toBe('en_US');
    expect(enHead.meta.find((m) => m.name === 'twitter:card')?.content).toBe('summary_large_image');

    const nb3 = SEED_SKILLS.find((s) => s.slug === 'nb3-pixel-scene-craft');
    expect(nb3).toBeDefined();
    if (!nb3) return;
    const zhCopy = buildSkillSeoCopy(nb3, 'zh');
    const zhHead = buildPageSeoHead({
      locale: 'zh',
      normalizedPath: `/skills/${nb3.slug}`,
      title: zhCopy.title,
      description: zhCopy.description,
      ogType: 'article',
    });
    expect(zhHead.meta.find((m) => m.title)?.title).toContain('AI Game Skills');
    expect(zhHead.meta.find((m) => m.property === 'og:type')?.content).toBe('article');
    expect(zhHead.meta.find((m) => m.property === 'og:locale')?.content).toBe('zh_CN');
    expect(zhHead.links.filter((l) => l.rel === 'canonical')).toEqual([
      { rel: 'canonical', href: 'https://aigameskills.com/zh/skills/nb3-pixel-scene-craft' },
    ]);
    expect(zhHead.meta.find((m) => m.property === 'og:image')?.content).toBe(
      'https://aigameskills.com/og-default.png',
    );
  });

  it('ships a valid 1200x630 PNG default OG image in public assets', () => {
    const png = readFileSync(new URL('../public/og-default.png', import.meta.url));
    expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
    expect(png.length).toBeLessThan(50_000);
  });
});

describe('llms.txt, Markdown negotiation, and JSON-LD (#6)', () => {
  it('evaluates Accept header quality weights accurately for Markdown negotiation', () => {
    expect(prefersMarkdown('text/markdown')).toBe(true);
    expect(prefersMarkdown('text/markdown;q=0.9, text/html;q=0.8')).toBe(true);
    expect(prefersMarkdown('text/markdown, text/html')).toBe(true);
    expect(prefersMarkdown('text/html, text/markdown;q=0.5')).toBe(false);
    expect(prefersMarkdown('text/html,application/xhtml+xml,*/*;q=0.8')).toBe(false);
    expect(prefersMarkdown('*/*')).toBe(false);
    expect(prefersMarkdown('text/markdown;q=0')).toBe(false);
    expect(prefersMarkdown(null)).toBe(false);
  });

  it('serves /llms.txt, /llms-full.txt, and negotiates Markdown across public routes without 406', async () => {
    const d1 = createInMemoryD1();
    await seedDatabase(d1);
    const env = { DB: d1, SITE_URL: 'https://aigameskills.com' };

    const llmsRes = await handleLlmsTxt(env);
    expect(llmsRes.status).toBe(200);
    expect(llmsRes.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    const llmsText = await llmsRes.text();
    expect(llmsText).toContain('# AI Game Skills');
    expect(llmsText).toContain('nb3-pixel-scene-craft');
    expect(llmsText).toContain('/zh/skills/nb3-pixel-scene-craft');

    const fullRes = await handleLlmsFullTxt(env);
    expect(fullRes.status).toBe(200);
    const fullText = await fullRes.text();
    expect(fullText).toContain('Upstream Commit:');
    expect(fullText).toContain('Bundled files (17):');

    const mdSkillRes = await handleMarkdownNegotiation(
      new Request('https://aigameskills.com/skills/nb3-pixel-scene-craft', {
        headers: { Accept: 'text/markdown' },
      }),
      env,
    );
    expect(mdSkillRes?.status).toBe(200);
    expect(mdSkillRes?.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    expect(mdSkillRes?.headers.get('Vary')).toBe('Accept');
    const mdSkill = await mdSkillRes?.text();
    expect(mdSkill).toContain('---\nname: nb3-pixel-scene-craft');
    expect(mdSkill).toContain('## Bundled Files');

    const mdMissing = await handleMarkdownNegotiation(
      new Request('https://aigameskills.com/zh/skills/no-such-skill', {
        headers: { Accept: 'text/markdown' },
      }),
      env,
    );
    expect(mdMissing?.status).toBe(404);
    expect(mdMissing?.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');

    const htmlRes = appendVaryAccept(
      new Response('<!doctype html><html></html>', {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    );
    expect(htmlRes.headers.get('Vary')).toBe('Accept');
  });

  it('produces valid JSON-LD structures without fabricated ratings', async () => {
    const d1 = createInMemoryD1();
    await seedDatabase(d1);
    const summaries = await listSkillSummaries(d1);
    const nb3 = summaries.find((s) => s.slug === 'nb3-pixel-scene-craft');
    expect(nb3).toBeDefined();
    if (!nb3) return;

    const allLd = [
      ...buildHomeJsonLd('en'),
      ...buildHomeJsonLd('zh'),
      ...buildSkillsCatalogJsonLd(
        'en',
        summaries.map((s) => ({ slug: s.slug, title: s.translations.en.title })),
      ),
      ...buildSkillDetailJsonLd(nb3, 'zh'),
    ];
    for (const block of allLd) {
      const parsed = JSON.parse(JSON.stringify(block)) as Record<string, unknown>;
      expect(parsed['@context']).toBe('https://schema.org');
      expect(typeof parsed['@type']).toBe('string');
      expect(JSON.stringify(parsed)).not.toContain('aggregateRating');
    }
  });
});

describe('IndexNow integration and font CLS stability (#7)', () => {
  it('serves IndexNow verification key file only when configured with a valid key', async () => {
    const key = resolveIndexNowKey('');
    expect(key).toMatch(/^[a-zA-Z0-9-]{8,128}$/);
    const hit = handleIndexNowKey(`/${key}.txt`, { INDEXNOW_KEY: key });
    expect(hit?.status).toBe(200);
    expect(hit?.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expect(await hit?.text()).toBe(key);

    expect(handleIndexNowKey('/other.txt', { INDEXNOW_KEY: key })).toBeNull();
    expect(handleIndexNowKey(`/${key}.txt`, {})).toBeNull();
    expect(handleIndexNowKey('/short.txt', { INDEXNOW_KEY: 'short' })).toBeNull();
  });

  it('ships public/icons.svg containing every SpriteIcon symbol', () => {
    const sprite = readFileSync(new URL('../public/icons.svg', import.meta.url), 'utf8');
    expect(sprite).toContain('<svg xmlns="http://www.w3.org/2000/svg">');
    for (const name of SPRITE_ICON_NAMES) {
      expect(sprite).toContain(`<symbol id="${name}" viewBox="0 0 256 256">`);
    }
  });

  it('builds deduplicated IndexNow submission payloads for single/multiple slugs and custom URLs', () => {
    const key = 'aigameskills-indexnow-2026';
    const withCore = buildIndexNowPayload({
      key,
      slugs: ['nb3-pixel-scene-craft', 'gamedev-craft', 'nb3-pixel-scene-craft'],
      urls: ['https://aigameskills.com/pricing'],
    });
    expect(withCore.host).toBe('aigameskills.com');
    expect(withCore.keyLocation).toBe(`https://aigameskills.com/${key}.txt`);
    expect(withCore.urlList).toEqual([
      'https://aigameskills.com/',
      'https://aigameskills.com/zh',
      'https://aigameskills.com/skills',
      'https://aigameskills.com/zh/skills',
      'https://aigameskills.com/skills/nb3-pixel-scene-craft',
      'https://aigameskills.com/zh/skills/nb3-pixel-scene-craft',
      'https://aigameskills.com/skills/gamedev-craft',
      'https://aigameskills.com/zh/skills/gamedev-craft',
      'https://aigameskills.com/pricing',
    ]);

    const withoutCore = buildIndexNowPayload({
      key,
      slugs: ['nb3-pixel-scene-craft'],
      includeCore: false,
    });
    expect(withoutCore.urlList).toEqual([
      'https://aigameskills.com/skills/nb3-pixel-scene-craft',
      'https://aigameskills.com/zh/skills/nb3-pixel-scene-craft',
    ]);
  });

  it('uses display=optional and metric-matched fallback @font-face declarations without from-font shifts', () => {
    const rootSrc = readFileSync(new URL('../src/routes/__root.tsx', import.meta.url), 'utf8');
    expect(rootSrc).toContain('display=optional');
    expect(rootSrc).not.toContain('display=swap');

    const cssSrc = readFileSync(new URL('../src/styles/pixel-theme.css', import.meta.url), 'utf8');
    expect(cssSrc).toContain('font-family: "Bricolage Fallback"');
    expect(cssSrc).toContain('font-family: "Jersey Fallback"');
    expect(cssSrc).toContain('font-family: "Silkscreen Fallback"');
    expect(cssSrc).toContain('font-family: "JetBrains Fallback"');
    expect(cssSrc).toContain('size-adjust:');
    expect(cssSrc).not.toContain('from-font');
  });
});
