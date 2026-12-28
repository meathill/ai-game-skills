import type { SkillSummary, SupportedLocale } from '@aigameskills/skills-spec';
import { localePath } from './i18n.ts';

export const SITE_ORIGIN = 'https://aigameskills.com';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-default.png`;
export const SITE_NAME = 'AI Game Skills';

export type JsonLdObject = Record<string, unknown>;

export interface PageSeoOptions {
  locale: SupportedLocale;
  normalizedPath: string;
  title: string;
  description: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  noIndex?: boolean;
  jsonLd?: JsonLdObject[];
}

export interface RouteMetaTag {
  title?: string;
  name?: string;
  property?: string;
  content?: string;
  'script:ld+json'?: JsonLdObject;
}

export interface RouteLinkTag {
  rel: string;
  href: string;
  hrefLang?: string;
}

export interface PageSeoHead {
  meta: RouteMetaTag[];
  links: RouteLinkTag[];
}

export function absoluteUrl(locale: SupportedLocale, normalizedPath: string): string {
  const path = localePath(locale, normalizedPath);
  return `${SITE_ORIGIN}${path}`;
}

export function buildPageSeoHead(options: PageSeoOptions): PageSeoHead {
  const {
    locale,
    normalizedPath,
    title,
    description,
    ogType = 'website',
    ogImage = DEFAULT_OG_IMAGE,
    noIndex = false,
    jsonLd = [],
  } = options;

  const canonicalUrl = absoluteUrl(locale, normalizedPath);
  const enUrl = absoluteUrl('en', normalizedPath);
  const zhUrl = absoluteUrl('zh', normalizedPath);

  const meta: RouteMetaTag[] = [
    { title },
    { name: 'description', content: description },
    ...(noIndex ? [{ name: 'robots', content: 'noindex, nofollow' }] : []),
    { property: 'og:type', content: ogType },
    { property: 'og:site_name', content: SITE_NAME },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: canonicalUrl },
    { property: 'og:locale', content: locale === 'zh' ? 'zh_CN' : 'en_US' },
    { property: 'og:locale:alternate', content: locale === 'zh' ? 'en_US' : 'zh_CN' },
    { property: 'og:image', content: ogImage },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    { property: 'og:image:alt', content: title },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: ogImage },
    ...jsonLd.map((entry) => ({ 'script:ld+json': entry })),
  ];

  const links: RouteLinkTag[] = noIndex
    ? []
    : [
        { rel: 'canonical', href: canonicalUrl },
        { rel: 'alternate', hrefLang: 'en', href: enUrl },
        { rel: 'alternate', hrefLang: 'zh-CN', href: zhUrl },
        { rel: 'alternate', hrefLang: 'x-default', href: enUrl },
      ];

  return { meta, links };
}

export const STATIC_PAGE_SEO = {
  home: {
    en: {
      title: 'AI Game Skills · Curated AI Skills for Game Makers',
      description:
        'Open-source AI game development skills for sprite slicing, Wang tilesets, seamless BGM loops, roguelike dungeons, balance sims, and Godot 4 / Unity.',
    },
    zh: {
      title: 'AI 游戏开发技能库 · AI Game Skills',
      description:
        '开源游戏研发 AI 技能卡带库：覆盖像素切帧、等距场景、Wang 瓦片、无缝配乐、肉鸽地牢、数值平衡与 Godot 4 / Unity 规范，支持免费 BYOK。',
    },
  },
  skills: {
    en: {
      title: 'Game Dev AI Skill Cartridges · AI Game Skills',
      description:
        'Browse open-source AI game development skill cartridges by class and engine for pixel art, SFX, roguelike maps, combat balance, narrative, and Godot 4.',
    },
    zh: {
      title: '全部游戏研发技能卡带 · AI Game Skills',
      description:
        '按赛道和引擎浏览开源 AI 游戏开发技能卡带，覆盖美术切图、音效配乐、程序化地牢、战斗数值、叙事图谱及 Godot 4 / Unity 工程规范。',
    },
  },
  pricing: {
    en: {
      title: 'Pricing & Mana Supply Shop · AI Game Skills',
      description:
        'Read and export every SKILL.md free with BYOK, or upgrade to Indie Pro for monthly Mana credits and one unified multi-modal AI key across your agents.',
    },
    zh: {
      title: '订阅与 Mana 补给站 · AI Game Skills',
      description:
        '所有 SKILL.md 永久免费阅读与 BYOK 导出。升级 Indie Pro 获取月度 Mana 额度、永久加油包与免配多平台 Key 的统一多模态 AI 代理。',
    },
  },
  community: {
    en: {
      title: 'Creator Community & Bounties · AI Game Skills',
      description:
        'Explore indie game maker showcases, free help requests, and Mana-backed bounties linked directly to open-source AI Game Skills cartridges.',
    },
    zh: {
      title: '创作互助社区与悬赏 · AI Game Skills',
      description:
        '浏览独立游戏创作者围绕开源 AI 技能卡带分享的作品、无偿互助求助与 Mana 悬赏任务，支持网站与远程 MCP 协同。',
    },
  },
} as const;

export function buildNoIndexHead(title: string): PageSeoHead {
  return {
    meta: [{ title }, { name: 'robots', content: 'noindex, nofollow' }],
    links: [],
  };
}

export function buildSkillSeoCopy(skill: SkillSummary, locale: SupportedLocale) {
  const localized = skill.translations[locale];
  const rawTitle = localized.seoTitle.trim() || `${localized.title} · ${SITE_NAME}`;
  const title = rawTitle.includes(SITE_NAME) ? rawTitle : `${rawTitle} · ${SITE_NAME}`;
  const description = localized.seoDescription.trim() || localized.summary.trim();
  return { title, description };
}

export function buildHomeJsonLd(locale: SupportedLocale): JsonLdObject[] {
  const homeUrl = absoluteUrl(locale, '/');
  const searchTarget = `${absoluteUrl(locale, '/skills')}?q={search_term_string}`;
  const seo = STATIC_PAGE_SEO.home[locale];
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: homeUrl,
      inLanguage: locale === 'zh' ? 'zh-CN' : 'en',
      description: seo.description,
      potentialAction: {
        '@type': 'SearchAction',
        target: searchTarget,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_ORIGIN,
      logo: DEFAULT_OG_IMAGE,
    },
  ];
}

export function buildSkillsCatalogJsonLd(
  locale: SupportedLocale,
  skills: SkillSummary[],
): JsonLdObject[] {
  const catalogUrl = absoluteUrl(locale, '/skills');
  const seo = STATIC_PAGE_SEO.skills[locale];
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: seo.title,
      description: seo.description,
      url: catalogUrl,
      inLanguage: locale === 'zh' ? 'zh-CN' : 'en',
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: skills.length,
        itemListElement: skills.map((skill, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: skill.translations[locale].title,
          description: skill.translations[locale].summary,
          url: absoluteUrl(locale, `/skills/${skill.slug}`),
        })),
      },
    },
  ];
}

export function buildSkillDetailJsonLd(
  skill: SkillSummary,
  locale: SupportedLocale,
): JsonLdObject[] {
  const localized = skill.translations[locale];
  const skillUrl = absoluteUrl(locale, `/skills/${skill.slug}`);
  const sourceCode: JsonLdObject = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: localized.title,
    description: localized.summary,
    url: skillUrl,
    version: skill.version,
    inLanguage: locale === 'zh' ? 'zh-CN' : 'en',
    keywords: [skill.category, ...skill.engines, ...skill.modalities].join(', '),
    author: {
      '@type': skill.authorName ? 'Person' : 'Organization',
      name: skill.authorName || SITE_NAME,
    },
    ...(skill.license ? { license: skill.license } : {}),
    ...(skill.sourceUrl ? { codeRepository: skill.sourceUrl } : {}),
  };
  const breadcrumb: JsonLdObject = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: locale === 'zh' ? '首页' : 'Home',
        item: absoluteUrl(locale, '/'),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: locale === 'zh' ? '技能卡带库' : 'Skills',
        item: absoluteUrl(locale, '/skills'),
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: localized.title,
        item: skillUrl,
      },
    ],
  };
  return [sourceCode, breadcrumb];
}
