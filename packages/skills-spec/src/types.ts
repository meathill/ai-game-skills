export const SKILL_CATEGORIES = [
  'visuals',
  'audio',
  'roguelike',
  'balance',
  'narrative',
  'engines',
] as const;

export type SkillCategorySlug = (typeof SKILL_CATEGORIES)[number];

export const GAME_ENGINES = [
  'godot4',
  'unity',
  'unreal',
  'phaser',
  'threejs',
  'ink',
  'twine',
  'universal',
] as const;

export type GameEngineTag = (typeof GAME_ENGINES)[number];

export const AI_MODALITIES = ['code', 'text', 'image', 'audio', 'video'] as const;

export type AiModality = (typeof AI_MODALITIES)[number];

export const SUPPORTED_LOCALES = ['en', 'zh'] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export type SkillBundleMode = 'hosted' | 'byok';

export interface SkillStatScores {
  tokenEfficiency: number;
  autonomy: number;
  complexity: number;
}

export interface SkillFileAsset {
  path: string;
  content: string;
  kind: 'script' | 'reference' | 'template';
}

export interface SkillSummaryLocalizedContent {
  locale: SupportedLocale;
  title: string;
  summary: string;
  seoTitle: string;
  seoDescription: string;
}

export interface SkillLocalizedContent extends SkillSummaryLocalizedContent {
  skillMarkdown: string;
  playgroundPromptTemplate: string;
  playgroundInputLabel: string;
  playgroundDefaultInput: string;
}

export interface SkillSummary {
  id: string;
  slug: string;
  isDeprecated?: boolean;
  category: SkillCategorySlug;
  status: 'draft' | 'published' | 'archived';
  version: string;
  engines: GameEngineTag[];
  modalities: AiModality[];
  stats: SkillStatScores;
  playgroundCostMana: number;
  playgroundModelClass: 'llm' | 'image' | 'audio' | 'video';
  featuredRank: number | null;
  installCount: number;
  authorName?: string | null;
  sourceUrl?: string | null;
  license?: string | null;
  upstreamCommit?: string | null;
  upstreamBranch?: string | null;
  upstreamPrUrl?: string | null;
  upstreamSyncedAt?: number | null;
  updatedAt?: number;
  fileCount?: number;
  translations: Record<SupportedLocale, SkillSummaryLocalizedContent>;
}

export interface SkillDefinition extends SkillSummary {
  translations: Record<SupportedLocale, SkillLocalizedContent>;
  files: SkillFileAsset[];
}

export interface CompiledSkillFile {
  path: string;
  content: string;
}

export interface CompileSkillOptions {
  mode: SkillBundleMode;
  locale: SupportedLocale;
  apiBaseUrl?: string;
}

export interface CompiledSkillBundle {
  slug: string;
  isDeprecated?: boolean;
  version: string;
  category: SkillCategorySlug;
  mode: SkillBundleMode;
  locale: SupportedLocale;
  files: CompiledSkillFile[];
  installCommand: string;
}

export interface CategoryMeta {
  slug: SkillCategorySlug;
  slotCode: string;
  label: Record<SupportedLocale, string>;
  tagline: Record<SupportedLocale, string>;
}

export const CATEGORY_METADATA: Record<SkillCategorySlug, CategoryMeta> = {
  visuals: {
    slug: 'visuals',
    slotCode: 'CLS-01',
    label: { en: 'Pixel & 2D Visuals', zh: '像素与 2D 美术' },
    tagline: {
      en: 'Spritesheets, Wang autotiles, and 9-slice HUD borders',
      zh: '精灵序列帧切图、Wang 无缝地形瓦片与 9-Slice UI 边框',
    },
  },
  audio: {
    slug: 'audio',
    slotCode: 'CLS-02',
    label: { en: 'SFX & Adaptive Audio', zh: '音效与自适应配乐' },
    tagline: {
      en: 'Retro combat SFX banks and seamless loop-point BGM stems',
      zh: '打击感复古音效合成与探索/战斗无缝循环分层配乐',
    },
  },
  roguelike: {
    slug: 'roguelike',
    slotCode: 'CLS-03',
    label: { en: 'ProcGen & Roguelike', zh: '肉鸽与程序化生成' },
    tagline: {
      en: 'BSP/WFC dungeons, Spire-like DAG maps, and ARPG loot pools',
      zh: 'BSP/WFC 地牢、尖塔式有向图节点与暗黑词缀池生成',
    },
  },
  balance: {
    slug: 'balance',
    slotCode: 'CLS-04',
    label: { en: 'Balance & Economy', zh: '数值策划与经济系统' },
    tagline: {
      en: 'Damage curves, TTK targets, Monte Carlo sims, and idle pacing',
      zh: '伤害护甲公式、TTK 拟合、蒙特卡洛对局仿真与放置曲线',
    },
  },
  narrative: {
    slug: 'narrative',
    slotCode: 'CLS-05',
    label: { en: 'Narrative & Text RPG', zh: '文字冒险与叙事架构' },
    tagline: {
      en: 'Anti-softlock mystery graphs, CRPG skill checks, and survival decks',
      zh: '推理线索防卡关图谱、CRPG 人格暗检定与生存事件抽卡池',
    },
  },
  engines: {
    slug: 'engines',
    slotCode: 'CLS-06',
    label: { en: 'Engines & Game Juice', zh: '游戏引擎与实战工程' },
    tagline: {
      en: 'Godot 4 idioms, zero-GC Unity architecture, and Phaser game feel',
      zh: 'Godot 4 规范纠偏、Unity 零 GC 架构与 Web 游戏打击感配方',
    },
  },
};
