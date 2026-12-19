import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  slotCode: text('slot_code').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  labelEn: text('label_en').notNull(),
  labelZh: text('label_zh').notNull(),
  taglineEn: text('tagline_en').notNull(),
  taglineZh: text('tagline_zh').notNull(),
});

export const skills = sqliteTable(
  'skills',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    status: text('status').notNull().default('published'),
    version: text('version').notNull().default('1.0.0'),
    enginesJson: text('engines_json').notNull(),
    modalitiesJson: text('modalities_json').notNull(),
    statTokenEfficiency: integer('stat_token_efficiency').notNull().default(8),
    statAutonomy: integer('stat_autonomy').notNull().default(8),
    statComplexity: integer('stat_complexity').notNull().default(6),
    playgroundCostMana: integer('playground_cost_mana').notNull().default(5),
    playgroundModelClass: text('playground_model_class').notNull().default('llm'),
    featuredRank: integer('featured_rank'),
    installCount: integer('install_count').notNull().default(0),
    authorName: text('author_name'),
    sourceUrl: text('source_url'),
    license: text('license'),
    upstreamCommit: text('upstream_commit'),
    upstreamBranch: text('upstream_branch'),
    upstreamPrUrl: text('upstream_pr_url'),
    upstreamSyncedAt: integer('upstream_synced_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    index('idx_skills_category_status').on(table.categoryId, table.status),
    index('idx_skills_featured').on(table.featuredRank),
  ],
);

export const skillTranslations = sqliteTable(
  'skill_translations',
  {
    id: text('id').primaryKey(),
    skillId: text('skill_id')
      .notNull()
      .references(() => skills.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    skillMarkdown: text('skill_markdown').notNull(),
    playgroundPromptTemplate: text('playground_prompt_template').notNull(),
    playgroundInputLabel: text('playground_input_label').notNull(),
    playgroundDefaultInput: text('playground_default_input').notNull(),
    seoTitle: text('seo_title').notNull(),
    seoDescription: text('seo_description').notNull(),
  },
  (table) => [uniqueIndex('idx_skill_translations_locale').on(table.skillId, table.locale)],
);

export const skillFiles = sqliteTable(
  'skill_files',
  {
    id: text('id').primaryKey(),
    skillId: text('skill_id')
      .notNull()
      .references(() => skills.id, { onDelete: 'cascade' }),
    path: text('path').notNull(),
    kind: text('kind').notNull().default('script'),
    content: text('content').notNull(),
  },
  (table) => [uniqueIndex('idx_skill_files_path').on(table.skillId, table.path)],
);
