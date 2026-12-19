import type { SkillDefinition } from '@aigameskills/skills-spec';
import {
  NB3_PIXEL_SCENE_CRAFT_MARKDOWN_EN,
  NB3_PIXEL_SCENE_CRAFT_MARKDOWN_ZH,
} from './assets/nb3-pixel-scene-craft-docs.ts';
import { NB3_PIXEL_SCENE_CRAFT_FILES } from './assets/nb3-pixel-scene-craft-files.ts';

export const COMMUNITY_VISUALS_SKILLS: SkillDefinition[] = [
  {
    id: 'sk_nb3_pixel_scene_craft',
    slug: 'nb3-pixel-scene-craft',
    category: 'visuals',
    status: 'published',
    version: '6.2.0',
    engines: ['threejs', 'godot4', 'unity', 'phaser', 'universal'],
    modalities: ['image', 'code'],
    stats: { tokenEfficiency: 8, autonomy: 9, complexity: 9 },
    playgroundCostMana: 8,
    playgroundModelClass: 'image',
    featuredRank: 4,
    installCount: 0,
    authorName: 'Cayden (@Cayden970207)',
    sourceUrl: 'https://github.com/cayden970207/nb3-pixel-scene-craft',
    license: 'MIT',
    upstreamCommit: '37dfea47b0590c6a65ceeba2c266a9c8be0c6517',
    upstreamBranch: 'main',
    upstreamPrUrl: 'https://github.com/cayden970207/nb3-pixel-scene-craft/pull/2',
    upstreamSyncedAt: 1797646845798,
    translations: {
      en: {
        locale: 'en',
        title: 'NB3 Isometric Pixel Scene Craft (V6.2)',
        summary:
          'Turn 3D orthographic greyboxes or 2D layouts into razor-sharp 5.25x hand-pixeled 2:1 isometric game scenes with (+0, +0) lock, zero tile seams, cool-grey albedo parity, and lossless prop patching.',
        skillMarkdown: NB3_PIXEL_SCENE_CRAFT_MARKDOWN_EN,
        playgroundPromptTemplate:
          'Generate a crisp 2:1 orthographic isometric pixel-art game scene tile (30-degree elevation, 45-degree azimuth) with unified 1px dark structural ink outlines (#241d22), neutral cool-grey architectural stone ground albedo (no warm golden/amber tint), zero anti-aliasing, zero people or UI, depicting: {{input}}',
        playgroundInputLabel: 'Isometric Scene Concept & Biome',
        playgroundDefaultInput:
          'Cozy European corner cafe with stone-rimmed empty tree pit, wooden patio counter, and slate-tiled cobblestone plaza',
        seoTitle: 'NB3 Isometric Pixel Scene Craft AI Skill - AI Game Skills',
        seoDescription:
          'Studio-grade 5.25x 2:1 isometric pixel-art scene pipeline with 3D greybox Domino reforge, DP seam restitching, and lossless prop patching by @Cayden970207.',
      },
      zh: {
        locale: 'zh',
        title: 'NB3 等距像素场景工坊（V6.2）',
        summary:
          '将 3D 正交灰模或 2D 构图重铸为工作室级 5.25× 2:1 等距手绘像素游戏场景：支持 (+0, +0) 锁位、零拼接缝、冷灰石板基底与零回炉无损道具替换。',
        skillMarkdown: NB3_PIXEL_SCENE_CRAFT_MARKDOWN_ZH,
        playgroundPromptTemplate:
          '生成一张锐利的 2:1 正交等距像素游戏场景瓦片（俯角 30°、方位角 45°），统一 1px 深色结构描边（#241d22），采用中性冷灰石灰岩地面基底（严禁暖黄/琥珀色偏），无抗锯齿羽化、无人物、无 UI，主题为：{{input}}',
        playgroundInputLabel: '等距像素场景主题与环境设定',
        playgroundDefaultInput:
          '欧式转角咖啡馆小广场：冷灰石板路面、圆形石砌空树坑、木质外摆吧台与深色瓦片屋顶',
        seoTitle: 'NB3 等距像素场景工坊 AI Skill - AI Game Skills',
        seoDescription:
          '由 @Cayden970207 开源的 V6.2 等距像素场景生产管线，涵盖 3D 灰模多米诺重绘、动态规划无缝缝合与无损道具微修。',
      },
    },
    files: NB3_PIXEL_SCENE_CRAFT_FILES,
  },
];
