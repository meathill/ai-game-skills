import type { SkillDefinition } from '@aigameskills/skills-spec';
import {
  GAMEDEV_CRAFT_MARKDOWN_EN,
  GAMEDEV_CRAFT_MARKDOWN_ZH,
} from './assets/gamedev-craft-docs.ts';
import { GAMEDEV_CRAFT_FILES } from './assets/gamedev-craft-files.ts';

export const COMMUNITY_ENGINES_SKILLS: SkillDefinition[] = [
  {
    id: 'sk_gamedev_craft',
    slug: 'gamedev-craft',
    category: 'engines',
    status: 'published',
    version: '1.0.0',
    engines: ['universal', 'godot4', 'unity', 'unreal', 'phaser', 'threejs'],
    modalities: ['code', 'text'],
    stats: { tokenEfficiency: 9, autonomy: 9, complexity: 8 },
    playgroundCostMana: 5,
    playgroundModelClass: 'llm',
    featuredRank: 5,
    installCount: 0,
    authorName: 'Nemanja Dragun (@nemanjadragun)',
    sourceUrl: 'https://github.com/ndragun92/gamedev-craft',
    license: 'MIT',
    upstreamCommit: '81f8576c1e7e24d97fc2ea39621a369d3888f760',
    upstreamBranch: 'main',
    upstreamPrUrl: null,
    upstreamSyncedAt: 1797697020974,
    translations: {
      en: {
        locale: 'en',
        title: 'GameDev Craft · 20 Engine-Agnostic Game Skills',
        summary:
          '20 practical game development skills and 60 shipped-game lessons for Claude Code and Codex — from vertical slice scoping, game feel, and frame pacing to AAA quality audits.',
        skillMarkdown: GAMEDEV_CRAFT_MARKDOWN_EN,
        playgroundPromptTemplate:
          'Act as a senior game director using GameDev Craft (audit, vertical-slice, controls, feedback, and frame-pacing checklists). Review this game milestone or design, separate tested observations from inferences, rank the top blockers and game-feel improvements, and end with one concrete next task and verification test for: {{input}}',
        playgroundInputLabel: 'Game Milestone, Genre & Current Bottleneck',
        playgroundDefaultInput:
          '2D action-roguelite vertical slice in Godot 4 preparing for Steam Next Fest demo — combat feels floaty and players drop off after the first boss room',
        seoTitle: 'GameDev Craft AI Skill Suite (20 Skills) - AI Game Skills',
        seoDescription:
          'Open-source 20-skill game development suite and 60 review lessons by Nemanja Dragun for auditing builds, tuning game feel, and shipping playable milestones.',
      },
      zh: {
        locale: 'zh',
        title: 'GameDev Craft · 20 套跨引擎游戏开发实战技能包',
        summary:
          '汇总两款真实上线游戏的 20 套跨引擎 Agent 技能与 60 条复盘问题：涵盖立项切片、操作手感、视觉可读性、帧率优化与发版前 AAA 级质量审计。',
        skillMarkdown: GAMEDEV_CRAFT_MARKDOWN_ZH,
        playgroundPromptTemplate:
          '请基于 GameDev Craft 实战规范（涵盖全局审计、垂直切片、操控手感、视听反馈与帧率稳定清单）对以下游戏版本或设计做一次严格评审，区分已验证事实与推断项，按优先级列出核心阻塞点与体验改进项，并在末尾给出一个具体可落地的下一步任务与验收测试：{{input}}',
        playgroundInputLabel: '游戏类型、当前里程碑与痛点描述',
        playgroundDefaultInput:
          '使用 Godot 4 开发的 2D 动作肉鸽 Demo，准备参加新品节：战斗打击感偏飘，玩家在第一个 Boss 房后流失明显',
        seoTitle: 'GameDev Craft 跨引擎游戏开发技能包（20合1）- AI Game Skills',
        seoDescription:
          '由 Nemanja Dragun 开源的 20 套跨引擎游戏开发 AI 技能与 60 条上线复盘清单，覆盖玩法审计、手感打磨、性能优化与发布验收。',
      },
    },
    files: GAMEDEV_CRAFT_FILES,
  },
];
