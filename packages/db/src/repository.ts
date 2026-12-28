import {
  type AiModality,
  CATEGORY_METADATA,
  type GameEngineTag,
  SKILL_CATEGORIES,
  type SkillCategorySlug,
  type SkillDefinition,
  type SkillFileAsset,
  type SkillLocalizedContent,
  type SkillSummary,
  type SkillSummaryLocalizedContent,
  type SupportedLocale,
} from '@aigameskills/skills-spec';

interface RawSkillRow {
  deprecated: number;
  id: string;
  slug: string;
  category_slug: SkillCategorySlug;
  status: 'draft' | 'published' | 'archived';
  version: string;
  engines_json: string;
  modalities_json: string;
  stat_token_efficiency: number;
  stat_autonomy: number;
  stat_complexity: number;
  playground_cost_mana: number;
  playground_model_class: 'llm' | 'image' | 'audio' | 'video';
  featured_rank: number | null;
  install_count: number;
  author_name: string | null;
  source_url: string | null;
  license: string | null;
  upstream_commit: string | null;
  upstream_branch: string | null;
  upstream_pr_url: string | null;
  upstream_synced_at: number | null;
  updated_at: number;
  file_count?: number;
}

interface RawSummaryTranslationRow {
  skill_id: string;
  locale: SupportedLocale;
  title: string;
  summary: string;
  seo_title: string;
  seo_description: string;
}

interface RawTranslationRow extends RawSummaryTranslationRow {
  skill_markdown: string;
  playground_prompt_template: string;
  playground_input_label: string;
  playground_default_input: string;
}

interface RawFileRow {
  skill_id: string;
  path: string;
  kind: 'script' | 'reference' | 'template';
  content: string;
}

function mapBaseSkillFields(row: RawSkillRow) {
  return {
    id: row.id,
    isDeprecated: !!row.deprecated,
    slug: row.slug,
    category: row.category_slug,
    status: row.status,
    version: row.version,
    engines: JSON.parse(row.engines_json) as GameEngineTag[],
    modalities: JSON.parse(row.modalities_json) as AiModality[],
    stats: {
      tokenEfficiency: row.stat_token_efficiency,
      autonomy: row.stat_autonomy,
      complexity: row.stat_complexity,
    },
    playgroundCostMana: row.playground_cost_mana,
    playgroundModelClass: row.playground_model_class,
    featuredRank: row.featured_rank,
    installCount: row.install_count,
    authorName: row.author_name ?? null,
    sourceUrl: row.source_url ?? null,
    license: row.license ?? null,
    upstreamCommit: row.upstream_commit ?? null,
    upstreamBranch: row.upstream_branch ?? null,
    upstreamPrUrl: row.upstream_pr_url ?? null,
    upstreamSyncedAt: row.upstream_synced_at ?? null,
    updatedAt: row.updated_at,
  };
}

function hydrateSkillSummaries(
  skillRows: RawSkillRow[],
  translationRows: RawSummaryTranslationRow[],
): SkillSummary[] {
  const transBySkill = new Map<
    string,
    Partial<Record<SupportedLocale, SkillSummaryLocalizedContent>>
  >();
  for (const t of translationRows) {
    const map = transBySkill.get(t.skill_id) ?? {};
    map[t.locale] = {
      locale: t.locale,
      title: t.title,
      summary: t.summary,
      seoTitle: t.seo_title,
      seoDescription: t.seo_description,
    };
    transBySkill.set(t.skill_id, map);
  }

  return skillRows.map((row) => {
    const locales = transBySkill.get(row.id) ?? {};
    const fallbackEn: SkillSummaryLocalizedContent = locales.en ?? {
      locale: 'en',
      title: row.slug,
      summary: '',
      seoTitle: row.slug,
      seoDescription: '',
    };
    const fallbackZh: SkillSummaryLocalizedContent = locales.zh ?? {
      ...fallbackEn,
      locale: 'zh',
    };

    return {
      ...mapBaseSkillFields(row),
      fileCount: Number(row.file_count ?? 0),
      translations: {
        en: fallbackEn,
        zh: fallbackZh,
      },
    };
  });
}

function hydrateSkills(
  skillRows: RawSkillRow[],
  translationRows: RawTranslationRow[],
  fileRows: RawFileRow[],
): SkillDefinition[] {
  const transBySkill = new Map<string, Partial<Record<SupportedLocale, SkillLocalizedContent>>>();
  for (const t of translationRows) {
    const map = transBySkill.get(t.skill_id) ?? {};
    map[t.locale] = {
      locale: t.locale,
      title: t.title,
      summary: t.summary,
      skillMarkdown: t.skill_markdown,
      playgroundPromptTemplate: t.playground_prompt_template,
      playgroundInputLabel: t.playground_input_label,
      playgroundDefaultInput: t.playground_default_input,
      seoTitle: t.seo_title,
      seoDescription: t.seo_description,
    };
    transBySkill.set(t.skill_id, map);
  }

  const filesBySkill = new Map<string, SkillFileAsset[]>();
  for (const f of fileRows) {
    const list = filesBySkill.get(f.skill_id) ?? [];
    list.push({ path: f.path, kind: f.kind, content: f.content });
    filesBySkill.set(f.skill_id, list);
  }

  return skillRows.map((row) => {
    const locales = transBySkill.get(row.id) ?? {};
    const fallbackEn: SkillLocalizedContent = locales.en ?? {
      locale: 'en',
      title: row.slug,
      summary: '',
      skillMarkdown: '',
      playgroundPromptTemplate: '{{input}}',
      playgroundInputLabel: 'Input',
      playgroundDefaultInput: '',
      seoTitle: row.slug,
      seoDescription: '',
    };
    const fallbackZh: SkillLocalizedContent = locales.zh ?? {
      ...fallbackEn,
      locale: 'zh',
    };

    return {
      ...mapBaseSkillFields(row),
      translations: {
        en: fallbackEn,
        zh: fallbackZh,
      },
      files: filesBySkill.get(row.id) ?? [],
    };
  });
}

export interface ListSkillsFilter {
  category?: SkillCategorySlug;
  engine?: GameEngineTag;
  modality?: AiModality;
  search?: string;
  includeDrafts?: boolean;
}

export interface SkillSitemapEntry {
  slug: string;
  updatedAt: number;
}

function buildSkillsWhereClause(filter: ListSkillsFilter): {
  whereClause: string;
  params: unknown[];
} {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (!filter.includeDrafts) {
    conditions.push("s.status = 'published'");
  }
  if (filter.category) {
    conditions.push('c.slug = ?');
    params.push(filter.category);
  }

  return {
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

function applyInMemorySkillFilters<T extends SkillSummary>(
  items: T[],
  filter: ListSkillsFilter,
): T[] {
  let result = items;
  if (filter.engine) {
    const targetEngine = filter.engine;
    result = result.filter((s) => s.engines.includes(targetEngine));
  }
  if (filter.modality) {
    const targetModality = filter.modality;
    result = result.filter((s) => s.modalities.includes(targetModality));
  }
  if (filter.search?.trim()) {
    const keyword = filter.search.trim().toLowerCase();
    result = result.filter(
      (s) =>
        s.slug.includes(keyword) ||
        s.translations.en.title.toLowerCase().includes(keyword) ||
        s.translations.en.summary.toLowerCase().includes(keyword) ||
        s.translations.zh.title.toLowerCase().includes(keyword) ||
        s.translations.zh.summary.toLowerCase().includes(keyword),
    );
  }
  return result;
}

export async function listPublishedSkillSitemapEntries(
  d1: D1Database,
): Promise<SkillSitemapEntry[]> {
  const { results } = await d1
    .prepare(
      `SELECT slug, updated_at
       FROM skills
       WHERE status = 'published'
       ORDER BY COALESCE(featured_rank, 9999) ASC, install_count DESC, updated_at DESC`,
    )
    .all<{ slug: string; updated_at: number }>();

  return results.map((row) => ({
    slug: row.slug,
    updatedAt: row.updated_at,
  }));
}

export async function listSkillSummaries(
  d1: D1Database,
  filter: ListSkillsFilter = {},
): Promise<SkillSummary[]> {
  const { whereClause, params } = buildSkillsWhereClause(filter);
  const query = `
    SELECT s.*, c.slug AS category_slug,
           EXISTS(SELECT 1 FROM skill_deprecations d WHERE d.skill_id=s.id) deprecated,
           (SELECT COUNT(*) FROM skill_files f WHERE f.skill_id = s.id) AS file_count
    FROM skills s
    JOIN categories c ON c.id = s.category_id
    ${whereClause}
    ORDER BY COALESCE(s.featured_rank, 9999) ASC, s.install_count DESC, s.updated_at DESC
  `;

  const { results: skillRows } = await d1
    .prepare(query)
    .bind(...params)
    .all<RawSkillRow>();

  if (skillRows.length === 0) {
    return [];
  }

  const { results: translationRows } = await d1
    .prepare(
      'SELECT skill_id, locale, title, summary, seo_title, seo_description FROM skill_translations',
    )
    .all<RawSummaryTranslationRow>();

  return applyInMemorySkillFilters(hydrateSkillSummaries(skillRows, translationRows), filter);
}

export async function listSkills(
  d1: D1Database,
  filter: ListSkillsFilter = {},
): Promise<SkillDefinition[]> {
  const { whereClause, params } = buildSkillsWhereClause(filter);
  const query = `
    SELECT s.*, c.slug AS category_slug, EXISTS(SELECT 1 FROM skill_deprecations d WHERE d.skill_id=s.id) deprecated
    FROM skills s
    JOIN categories c ON c.id = s.category_id
    ${whereClause}
    ORDER BY COALESCE(s.featured_rank, 9999) ASC, s.install_count DESC, s.updated_at DESC
  `;

  const { results: skillRows } = await d1
    .prepare(query)
    .bind(...params)
    .all<RawSkillRow>();

  if (skillRows.length === 0) {
    return [];
  }

  const { results: translationRows } = await d1
    .prepare('SELECT * FROM skill_translations')
    .all<RawTranslationRow>();
  const { results: fileRows } = await d1.prepare('SELECT * FROM skill_files').all<RawFileRow>();

  return applyInMemorySkillFilters(hydrateSkills(skillRows, translationRows, fileRows), filter);
}

export async function getSkillBySlug(
  d1: D1Database,
  slug: string,
  includeDrafts = false,
): Promise<SkillDefinition | null> {
  const statusSql = includeDrafts ? '' : "AND s.status = 'published'";
  const row = await d1
    .prepare(
      `SELECT s.*, c.slug AS category_slug, EXISTS(SELECT 1 FROM skill_deprecations d WHERE d.skill_id=s.id) deprecated
       FROM skills s
       JOIN categories c ON c.id = s.category_id
       WHERE s.slug = ? ${statusSql}`,
    )
    .bind(slug)
    .first<RawSkillRow>();

  if (!row) {
    return null;
  }

  const { results: trans } = await d1
    .prepare('SELECT * FROM skill_translations WHERE skill_id = ?')
    .bind(row.id)
    .all<RawTranslationRow>();
  const { results: files } = await d1
    .prepare('SELECT * FROM skill_files WHERE skill_id = ?')
    .bind(row.id)
    .all<RawFileRow>();

  return hydrateSkills([row], trans, files)[0] ?? null;
}

export async function ensureCategoriesSeeded(d1: D1Database): Promise<void> {
  const statements = SKILL_CATEGORIES.map((slug, index) => {
    const meta = CATEGORY_METADATA[slug];
    return d1
      .prepare(
        `INSERT INTO categories (id, slug, slot_code, sort_order, label_en, label_zh, tagline_en, tagline_zh)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET
           slot_code = excluded.slot_code,
           sort_order = excluded.sort_order,
           label_en = excluded.label_en,
           label_zh = excluded.label_zh,
           tagline_en = excluded.tagline_en,
           tagline_zh = excluded.tagline_zh`,
      )
      .bind(
        `cat_${slug}`,
        slug,
        meta.slotCode,
        index + 1,
        meta.label.en,
        meta.label.zh,
        meta.tagline.en,
        meta.tagline.zh,
      );
  });

  await d1.batch(statements);
}

export async function upsertSkillDefinition(
  d1: D1Database,
  skill: SkillDefinition,
  nowMs = Date.now(),
): Promise<void> {
  await ensureCategoriesSeeded(d1);
  const categoryId = `cat_${skill.category}`;

  const statements: D1PreparedStatement[] = [
    d1
      .prepare(
        `INSERT INTO skills (
          id, slug, category_id, status, version, engines_json, modalities_json,
          stat_token_efficiency, stat_autonomy, stat_complexity,
          playground_cost_mana, playground_model_class, featured_rank, install_count,
          author_name, source_url, license,
          upstream_commit, upstream_branch, upstream_pr_url, upstream_synced_at,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(slug) DO UPDATE SET
          category_id = excluded.category_id,
          status = excluded.status,
          version = excluded.version,
          engines_json = excluded.engines_json,
          modalities_json = excluded.modalities_json,
          stat_token_efficiency = excluded.stat_token_efficiency,
          stat_autonomy = excluded.stat_autonomy,
          stat_complexity = excluded.stat_complexity,
          playground_cost_mana = excluded.playground_cost_mana,
          playground_model_class = excluded.playground_model_class,
          featured_rank = excluded.featured_rank,
          author_name = excluded.author_name,
          source_url = excluded.source_url,
          license = excluded.license,
          upstream_commit = excluded.upstream_commit,
          upstream_branch = excluded.upstream_branch,
          upstream_pr_url = excluded.upstream_pr_url,
          upstream_synced_at = excluded.upstream_synced_at,
          updated_at = excluded.updated_at`,
      )
      .bind(
        skill.id,
        skill.slug,
        categoryId,
        skill.status,
        skill.version,
        JSON.stringify(skill.engines),
        JSON.stringify(skill.modalities),
        skill.stats.tokenEfficiency,
        skill.stats.autonomy,
        skill.stats.complexity,
        skill.playgroundCostMana,
        skill.playgroundModelClass,
        skill.featuredRank,
        skill.installCount,
        skill.authorName?.trim() || null,
        skill.sourceUrl?.trim() || null,
        skill.license?.trim() || null,
        skill.upstreamCommit?.trim() || null,
        skill.upstreamBranch?.trim() || null,
        skill.upstreamPrUrl?.trim() || null,
        skill.upstreamSyncedAt ?? null,
        nowMs,
        nowMs,
      ),
  ];

  const storedRow = await d1
    .prepare('SELECT id FROM skills WHERE slug = ?')
    .bind(skill.slug)
    .first<{ id: string }>();
  const effectiveSkillId = storedRow?.id ?? skill.id;
  if (skill.isDeprecated !== undefined)
    statements.push(
      d1
        .prepare(
          skill.isDeprecated
            ? 'INSERT OR IGNORE INTO skill_deprecations VALUES(?)'
            : 'DELETE FROM skill_deprecations WHERE skill_id=?',
        )
        .bind(effectiveSkillId),
    );

  for (const locale of ['en', 'zh'] as const) {
    const tr = skill.translations[locale];
    statements.push(
      d1
        .prepare(
          `INSERT INTO skill_translations (
            id, skill_id, locale, title, summary, skill_markdown,
            playground_prompt_template, playground_input_label, playground_default_input,
            seo_title, seo_description
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(skill_id, locale) DO UPDATE SET
            title = excluded.title,
            summary = excluded.summary,
            skill_markdown = excluded.skill_markdown,
            playground_prompt_template = excluded.playground_prompt_template,
            playground_input_label = excluded.playground_input_label,
            playground_default_input = excluded.playground_default_input,
            seo_title = excluded.seo_title,
            seo_description = excluded.seo_description`,
        )
        .bind(
          `tr_${effectiveSkillId}_${locale}`,
          effectiveSkillId,
          locale,
          tr.title,
          tr.summary,
          tr.skillMarkdown,
          tr.playgroundPromptTemplate,
          tr.playgroundInputLabel,
          tr.playgroundDefaultInput,
          tr.seoTitle,
          tr.seoDescription,
        ),
    );
  }

  statements.push(d1.prepare('DELETE FROM skill_files WHERE skill_id = ?').bind(effectiveSkillId));
  for (const file of skill.files) {
    statements.push(
      d1
        .prepare(
          'INSERT INTO skill_files (id, skill_id, path, kind, content) VALUES (?, ?, ?, ?, ?)',
        )
        .bind(crypto.randomUUID(), effectiveSkillId, file.path, file.kind, file.content),
    );
  }

  await d1.batch(statements);
}

export async function incrementSkillInstallCount(d1: D1Database, slug: string): Promise<void> {
  await d1
    .prepare('UPDATE skills SET install_count = install_count + 1 WHERE slug = ?')
    .bind(slug)
    .run();
}
