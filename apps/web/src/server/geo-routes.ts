import { getSkillBySlug, listSkills, listSkillSummaries } from '@aigameskills/db';
import {
  buildSkillMarkdownDocument,
  CATEGORY_METADATA,
  CLI_COMMAND,
  GAME_ENGINES,
  type GameEngineTag,
  SKILL_CATEGORIES,
  type SkillCategorySlug,
  type SkillDefinition,
  type SkillSummary,
  type SupportedLocale,
} from '@aigameskills/skills-spec';
import { STATIC_PAGE_SEO } from '../lib/seo.ts';
import type { WorkerRuntimeBindings } from './env-config.ts';
import { getCanonicalSiteOrigin } from './seo-middleware.ts';

const PUBLIC_CACHE_CONTROL = 'public, max-age=300, s-maxage=300';

function textResponse(
  body: string,
  contentType: string,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': PUBLIC_CACHE_CONTROL,
      ...extraHeaders,
    },
  });
}

function localizedPageUrl(origin: string, locale: SupportedLocale, path: string): string {
  if (locale === 'en') {
    return `${origin}${path}`;
  }
  return path === '/' ? `${origin}/zh` : `${origin}/zh${path}`;
}

function parseAcceptQuality(range: string): { mime: string; q: number } {
  const parts = range
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);
  const mime = (parts[0] ?? '').toLowerCase();
  let q = 1;
  for (const param of parts.slice(1)) {
    const [key, value] = param.split('=').map((s) => s.trim().toLowerCase());
    if (key === 'q' && value !== undefined) {
      const parsed = Number.parseFloat(value);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
        q = parsed;
      } else {
        q = 0;
      }
    }
  }
  return { mime, q };
}

export function prefersMarkdown(acceptHeader: string | null): boolean {
  if (!acceptHeader?.trim()) {
    return false;
  }
  let markdownQ = -1;
  let htmlQ = -1;
  for (const token of acceptHeader.split(',')) {
    const { mime, q } = parseAcceptQuality(token);
    if (mime === 'text/markdown') {
      markdownQ = Math.max(markdownQ, q);
    } else if (mime === 'text/html' || mime === 'application/xhtml+xml') {
      htmlQ = Math.max(htmlQ, q);
    }
  }
  if (markdownQ <= 0) {
    return false;
  }
  return markdownQ >= htmlQ;
}

export function appendVaryAccept(response: Response): Response {
  const contentType = response.headers.get('Content-Type') ?? '';
  if (!contentType.includes('text/html')) {
    return response;
  }
  const existingVary = response.headers.get('Vary') ?? '';
  const tokens = existingVary
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.includes('accept')) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set('Vary', existingVary ? `${existingVary}, Accept` : 'Accept');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function buildGroupedSkillLines(origin: string, skills: SkillSummary[]): string[] {
  const lines: string[] = [];
  for (const category of SKILL_CATEGORIES) {
    const group = skills.filter((s) => s.category === category);
    if (group.length === 0) {
      continue;
    }
    const meta = CATEGORY_METADATA[category];
    lines.push(`### ${meta.label.en} / ${meta.label.zh}`, '');
    for (const skill of group) {
      const enUrl = localizedPageUrl(origin, 'en', `/skills/${skill.slug}`);
      const zhUrl = localizedPageUrl(origin, 'zh', `/skills/${skill.slug}`);
      lines.push(
        `- [${skill.translations.en.title}](${enUrl}) ([ZH](${zhUrl})) — ${skill.translations.en.summary}`,
      );
    }
    lines.push('');
  }
  return lines;
}

export async function handleLlmsTxt(
  env: Pick<WorkerRuntimeBindings, 'DB' | 'SITE_URL'>,
): Promise<Response> {
  const origin = getCanonicalSiteOrigin(env);
  const skills = await listSkillSummaries(env.DB);
  const lines = [
    '# AI Game Skills',
    '',
    '> Curated open-source AI game development skill cartridges (SKILL.md + bundled scripts/references) with an optional unified multi-modal AI proxy.',
    '',
    '## Quick Start & APIs',
    `- CLI list: \`${CLI_COMMAND} list\``,
    `- CLI install: \`${CLI_COMMAND} add <slug>\``,
    `- Skills catalog API: ${origin}/api/v1/skills`,
    `- Skill bundle API: ${origin}/api/v1/skills/<slug>/bundle?locale=en|zh&mode=byok|hosted`,
    `- Remote MCP endpoint: ${origin}/mcp`,
    `- Full LLM index: ${origin}/llms-full.txt`,
    `- Sitemap: ${origin}/sitemap.xml`,
    '',
    '## Core Pages',
    `- [Home (EN)](${origin}/) | [首页 (ZH)](${origin}/zh)`,
    `- [Skill Directory (EN)](${origin}/skills) | [技能卡带库 (ZH)](${origin}/zh/skills)`,
    `- [Pricing & Mana Supply Shop (EN)](${origin}/pricing) | [订阅与补给站 (ZH)](${origin}/zh/pricing)`,
    `- [Creator Community (EN)](${origin}/community) | [创作社区 (ZH)](${origin}/zh/community)`,
    '',
    `## Published Skills (${skills.length})`,
    '',
    ...buildGroupedSkillLines(origin, skills),
  ];
  return textResponse(lines.join('\n'), 'text/plain; charset=utf-8');
}

function formatSkillFullSection(origin: string, skill: SkillDefinition): string[] {
  const enUrl = localizedPageUrl(origin, 'en', `/skills/${skill.slug}`);
  const zhUrl = localizedPageUrl(origin, 'zh', `/skills/${skill.slug}`);
  const filePaths = skill.files.map((f) => f.path).join(', ') || 'None';
  return [
    `---`,
    '',
    `## ${skill.translations.en.title} (\`${skill.slug}\`)`,
    '',
    `- URL (EN): ${enUrl}`,
    `- URL (ZH): ${zhUrl}`,
    `- Category: ${skill.category}`,
    `- Version: ${skill.version}`,
    `- Engines: ${skill.engines.join(', ')}`,
    `- Modalities: ${skill.modalities.join(', ')}`,
    ...(skill.authorName ? [`- Author: ${skill.authorName}`] : []),
    ...(skill.license ? [`- License: ${skill.license}`] : []),
    ...(skill.sourceUrl ? [`- Source: ${skill.sourceUrl}`] : []),
    ...(skill.upstreamCommit ? [`- Upstream Commit: ${skill.upstreamCommit}`] : []),
    `- Install: \`${CLI_COMMAND} add ${skill.slug}\``,
    `- Bundled files (${skill.files.length}): ${filePaths}`,
    '',
    skill.translations.en.skillMarkdown.trim(),
    '',
  ];
}

export async function handleLlmsFullTxt(
  env: Pick<WorkerRuntimeBindings, 'DB' | 'SITE_URL'>,
): Promise<Response> {
  const origin = getCanonicalSiteOrigin(env);
  const skills = await listSkills(env.DB);
  const lines = [
    '# AI Game Skills — Full Reference Index',
    '',
    '> Complete index of all published AI Game Skills, metadata, install commands, bundled assets, and SKILL.md instructions.',
    '',
    `- Compact index: ${origin}/llms.txt`,
    `- Catalog API: ${origin}/api/v1/skills`,
    `- CLI: \`${CLI_COMMAND} add <slug>\``,
    '',
    ...skills.flatMap((skill) => formatSkillFullSection(origin, skill)),
  ];
  return textResponse(lines.join('\n'), 'text/plain; charset=utf-8');
}

function buildMarkdownSkillDetail(
  origin: string,
  skill: SkillDefinition,
  locale: SupportedLocale,
): string {
  const localized = skill.translations[locale];
  const doc = buildSkillMarkdownDocument(skill, localized, 'byok', `${origin}/api/v1`);
  const fileSection =
    skill.files.length > 0
      ? [
          '',
          '## Bundled Files',
          ...skill.files.map((f) => `- \`${f.path}\` (${f.kind}, ${f.content.length} bytes)`),
        ]
      : [];
  return [
    doc.trim(),
    ...fileSection,
    '',
    '## Install',
    `\`\`\`bash`,
    `${CLI_COMMAND} add ${skill.slug}`,
    `\`\`\``,
    `- Canonical URL: ${localizedPageUrl(origin, locale, `/skills/${skill.slug}`)}`,
    `- Bundle JSON: ${origin}/api/v1/skills/${skill.slug}/bundle?locale=${locale}&mode=byok`,
    '',
  ].join('\n');
}

export async function handleMarkdownNegotiation(
  request: Request,
  env: Pick<WorkerRuntimeBindings, 'DB' | 'SITE_URL'>,
): Promise<Response | null> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return null;
  }
  if (!prefersMarkdown(request.headers.get('Accept'))) {
    return null;
  }

  const url = new URL(request.url);
  const { pathname, searchParams } = url;
  const isZh = pathname === '/zh' || pathname.startsWith('/zh/');
  const locale: SupportedLocale = isZh ? 'zh' : 'en';
  const normalizedPath = isZh ? pathname.slice(3) || '/' : pathname;
  const origin = getCanonicalSiteOrigin(env);
  const mdHeaders = { Vary: 'Accept' };

  if (normalizedPath === '/') {
    const skills = await listSkillSummaries(env.DB);
    const seo = STATIC_PAGE_SEO.home[locale];
    const body = [
      `# ${seo.title}`,
      '',
      seo.description,
      '',
      `- Directory: ${localizedPageUrl(origin, locale, '/skills')}`,
      `- Pricing: ${localizedPageUrl(origin, locale, '/pricing')}`,
      `- Community: ${localizedPageUrl(origin, locale, '/community')}`,
      `- CLI: \`${CLI_COMMAND} list\``,
      `- Full index: ${origin}/llms.txt`,
      '',
      `## Published Skills (${skills.length})`,
      '',
      ...buildGroupedSkillLines(origin, skills),
    ].join('\n');
    return textResponse(body, 'text/markdown; charset=utf-8', 200, mdHeaders);
  }

  if (normalizedPath === '/skills') {
    const rawCat = searchParams.get('category') as SkillCategorySlug | null;
    const rawEngine = searchParams.get('engine') as GameEngineTag | null;
    const keyword = searchParams.get('q') ?? searchParams.get('search') ?? undefined;
    const skills = await listSkillSummaries(env.DB, {
      category: rawCat && SKILL_CATEGORIES.includes(rawCat) ? rawCat : undefined,
      engine: rawEngine && GAME_ENGINES.includes(rawEngine) ? rawEngine : undefined,
      search: keyword?.trim() || undefined,
    });
    const seo = STATIC_PAGE_SEO.skills[locale];
    const body = [
      `# ${seo.title}`,
      '',
      seo.description,
      '',
      ...buildGroupedSkillLines(origin, skills),
    ].join('\n');
    return textResponse(body, 'text/markdown; charset=utf-8', 200, mdHeaders);
  }

  const skillMatch = normalizedPath.match(/^\/skills\/([a-z0-9-]+)$/);
  if (skillMatch?.[1]) {
    const skill = await getSkillBySlug(env.DB, skillMatch[1]);
    if (!skill) {
      return textResponse(
        `# 404 Not Found\n\nSkill \`${skillMatch[1]}\` was not found.\n`,
        'text/markdown; charset=utf-8',
        404,
        mdHeaders,
      );
    }
    const body = buildMarkdownSkillDetail(origin, skill, locale);
    return textResponse(body, 'text/markdown; charset=utf-8', 200, mdHeaders);
  }

  if (normalizedPath === '/pricing') {
    const seo = STATIC_PAGE_SEO.pricing[locale];
    const body = [
      `# ${seo.title}`,
      '',
      seo.description,
      '',
      '- **Starter**: $0 — 50 starter Mana, unlimited SKILL.md browsing & BYOK export.',
      '- **Indie Pro (Monthly)**: $19/mo — 2,000 monthly Mana, multiple AGS_API_KEY tokens, R2 asset hosting.',
      '- **Studio Annual**: $180/yr — 2,500 monthly Mana (30,000/yr).',
      '- **Top-Up Packs**: +1,000 Mana ($10) / +4,000 Mana ($35), never expire.',
      '',
    ].join('\n');
    return textResponse(body, 'text/markdown; charset=utf-8', 200, mdHeaders);
  }

  if (normalizedPath === '/community') {
    const seo = STATIC_PAGE_SEO.community[locale];
    const body = [
      `# ${seo.title}`,
      '',
      seo.description,
      '',
      `- Works API: ${origin}/api/v1/community/works`,
      `- Requests API: ${origin}/api/v1/community/requests`,
      `- Remote MCP: ${origin}/mcp`,
      '',
    ].join('\n');
    return textResponse(body, 'text/markdown; charset=utf-8', 200, mdHeaders);
  }

  return null;
}
