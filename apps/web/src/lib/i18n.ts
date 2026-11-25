import type { SkillCategorySlug, SupportedLocale } from '@aigameskills/skills-spec';

export function resolveLocale(rawLocale?: string): SupportedLocale {
  return rawLocale === 'zh' ? 'zh' : 'en';
}

export function localePath(locale: SupportedLocale, path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (locale === 'en') {
    return normalized;
  }
  return normalized === '/' ? '/zh' : `/zh${normalized}`;
}

export const CATEGORY_COLOR_VAR: Record<SkillCategorySlug, string> = {
  visuals: 'var(--cls-visuals)',
  audio: 'var(--cls-audio)',
  roguelike: 'var(--cls-roguelike)',
  balance: 'var(--cls-balance)',
  narrative: 'var(--cls-narrative)',
  engines: 'var(--cls-engines)',
};

export interface StorefrontCopy {
  navDirectory: string;
  navPricing: string;
  navDashboard: string;
  navSignIn: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  cliBannerLabel: string;
  mysteryTitle: string;
  mysterySubtitle: string;
  mysteryButton: string;
  classesHeading: string;
  featuredHeading: string;
  viewAllSkills: string;
  whySubscribeHeading: string;
  freeColumnTitle: string;
  proColumnTitle: string;
  statEfficiency: string;
  statAutonomy: string;
  statComplexity: string;
  copyCli: string;
  copiedCli: string;
  playgroundTitle: string;
  playgroundRunBtn: string;
  playgroundRunning: string;
  downloadByok: string;
  filterAllClasses: string;
  filterAllEngines: string;
  searchPlaceholder: string;
}

export const STOREFRONT_COPY: Record<SupportedLocale, StorefrontCopy> = {
  en: {
    navDirectory: 'CARTRIDGES',
    navPricing: 'SUPPLY SHOP',
    navDashboard: 'CONSOLE',
    navSignIn: 'INSERT COIN / LOGIN',
    heroEyebrow: 'SLOT 01 · AI SKILLS FOR GAME MAKERS',
    heroTitle: 'STOP PROMPTING BLIND. SLOT REAL GAME DEV KNOW-HOW.',
    heroSubtitle:
      'Open-source AI skills engineered for sprite slicing, Wang autotiles, seamless BGM loops, seeded roguelike dungeons, Monte Carlo combat math, and Godot 4 / Unity idioms. Run free with BYOK, or plug in one unified Mana key for code, art, SFX, and video.',
    heroPrimaryCta: 'BROWSE 15+ CARTRIDGES',
    heroSecondaryCta: 'GET UNIFIED MANA KEY',
    cliBannerLabel: 'ONE-LINE AGENT INSTALL',
    mysteryTitle: 'MYSTERY CARTRIDGE GACHA',
    mysterySubtitle: 'Pull the arcade lever to load a random specialized game-making skill.',
    mysteryButton: 'PULL LEVER',
    classesHeading: 'SELECT SKILL CLASS',
    featuredHeading: 'FEATURED ROM CARTRIDGES',
    viewAllSkills: 'EXPLORE ALL CARTRIDGES',
    whySubscribeHeading: 'OPEN KNOWLEDGE. PAID SUPERPOWERS.',
    freeColumnTitle: 'MANUAL / BYOK MODE (FREE)',
    proColumnTitle: 'INDIE PRO + MANA PROXY ($19/MO)',
    statEfficiency: 'TOKEN EFF.',
    statAutonomy: 'AUTONOMY',
    statComplexity: 'DEPTH',
    copyCli: 'COPY CLI',
    copiedCli: 'COPIED!',
    playgroundTitle: 'LIVE CRT SKILL PLAYGROUND',
    playgroundRunBtn: 'RUN SKILL',
    playgroundRunning: 'EXECUTING...',
    downloadByok: 'DOWNLOAD BYOK BUNDLE (.JSON)',
    filterAllClasses: 'All Classes',
    filterAllEngines: 'All Engines',
    searchPlaceholder: 'Search sprites, roguelike, TTK, Godot 4, detective...',
  },
  zh: {
    navDirectory: '技能卡带库',
    navPricing: 'Mana 补给站',
    navDashboard: '开发者主机',
    navSignIn: '投币登录 / 注册',
    heroEyebrow: 'SLOT 01 · 专为 AI 游戏开发者锻造的技能卡带',
    heroTitle: '别再让通用大模型瞎猜游戏工程细节。插卡即获专业 Know-How。',
    heroSubtitle:
      '覆盖零杂色精灵切帧、Wang 无缝地形、探索/战斗无缝循环配乐、确定性种子肉鸽地图、万次蒙特卡洛数值平衡、推理防卡关图谱与 Godot 4 / Unity 纠偏规范。全部 Skill 免费开放，订阅即可一键 CLI 同步并共享统一多模态 Mana 额度（写代码、生像素图、配音效、出视频免配多平台 Key）。',
    heroPrimaryCta: '浏览全部技能卡带',
    heroSecondaryCta: '获取统一 Mana 密钥',
    cliBannerLabel: '终端一键装载到 Claude / Antigravity / Cursor',
    mysteryTitle: '神秘卡带扭蛋机',
    mysterySubtitle: '拉下街机摇杆，随机抽取一张细分赛道游戏开发灵感卡带进入演练场。',
    mysteryButton: '拉下摇杆抽卡',
    classesHeading: '六大游戏研发赛道',
    featuredHeading: '精选游戏研发 ROM 卡带',
    viewAllSkills: '查看完整卡带目录',
    whySubscribeHeading: '知识完全开放，为极致省心与统一多模态买单',
    freeColumnTitle: '手动 BYOK 折腾模式（永久免费）',
    proColumnTitle: 'Indie Pro 订阅 + 统一 AI 网关（$19/月）',
    statEfficiency: 'Token 效率',
    statAutonomy: '自主闭环度',
    statComplexity: '专业深度',
    copyCli: '复制安装命令',
    copiedCli: '已复制!',
    playgroundTitle: 'CRT 街机实时演练场',
    playgroundRunBtn: '投币试跑 Skill',
    playgroundRunning: '生成运算中...',
    downloadByok: '下载 BYOK 离线包 (.JSON)',
    filterAllClasses: '全部赛道',
    filterAllEngines: '全部引擎',
    searchPlaceholder: '搜索：序列帧、肉鸽地牢、TTK 数值、Godot 4、推理线索...',
  },
};
