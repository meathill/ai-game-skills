import { describe, expect, it } from 'vitest';
import { compileSkillBundle, type SkillDefinition, validateSkillDefinition } from '../src/index.ts';

function createSampleSkill(): SkillDefinition {
  return {
    id: 'skill_roguelike_01',
    slug: 'roguelike-dungeon-architect',
    category: 'roguelike',
    status: 'published',
    version: '1.2.0',
    engines: ['godot4', 'unity', 'phaser'],
    modalities: ['code', 'text'],
    stats: {
      tokenEfficiency: 9,
      autonomy: 8,
      complexity: 7,
    },
    playgroundCostMana: 5,
    playgroundModelClass: 'llm',
    featuredRank: 1,
    installCount: 320,
    translations: {
      en: {
        locale: 'en',
        title: 'Roguelike Dungeon & DAG Map Architect',
        summary: 'Generate BSP rooms, WFC tile constraints, and Slay-the-Spire style node graphs.',
        skillMarkdown: '# Roguelike Dungeon Architect\n\nUse deterministic PRNG seeds.',
        playgroundPromptTemplate: 'Design a 3-act roguelike map graph for: {{input}}',
        playgroundInputLabel: 'Core Game Theme & Mechanics',
        playgroundDefaultInput: 'Deckbuilder submarine crawler with oxygen pressure',
        seoTitle: 'Roguelike Dungeon Architect AI Skill - AI Game Skills',
        seoDescription: 'Procedural map generation skill for Godot 4, Unity, and Phaser.',
      },
      zh: {
        locale: 'zh',
        title: '肉鸽地牢与尖塔节点图架构师',
        summary: '生成确定性种子的 BSP 房间切分、波函数坍缩约束与杀戮尖塔式 DAG 地图。',
        skillMarkdown: '# 肉鸽地牢架构师\n\n始终使用可复现伪随机数种子（Seeded PRNG）。',
        playgroundPromptTemplate: '请为以下主题设计三幕肉鸽节点地图结构：{{input}}',
        playgroundInputLabel: '游戏题材与核心机制',
        playgroundDefaultInput: '深海潜艇卡牌肉鸽，含氧气压力衰减系统',
        seoTitle: '肉鸽地牢地图生成 AI Skill - AI Game Skills',
        seoDescription: '适用于 Godot 4、Unity 与 Phaser 的程序化地图生成技能包。',
      },
    },
    files: [
      {
        path: 'scripts/generate-dag.ts',
        kind: 'script',
        content: '// __AGS_RUNTIME_CONFIG__\nexport const READY = true;\n',
      },
    ],
  };
}

describe('@aigameskills/skills-spec compiler', () => {
  it('validates a well-formed skill definition with zero errors', () => {
    const skill = createSampleSkill();
    expect(validateSkillDefinition(skill)).toEqual([]);
  });

  it('rejects invalid slugs and out-of-range stat scores', () => {
    const broken = createSampleSkill();
    broken.slug = 'Invalid Slug!';
    broken.stats.autonomy = 12;

    const errors = validateSkillDefinition(broken);
    expect(errors.length).toBeGreaterThanOrEqual(2);
    expect(errors[0]).toContain('Invalid kebab-case slug');
  });

  it('compiles hosted bundle with unified proxy endpoint and AGS_API_KEY', () => {
    const skill = createSampleSkill();
    const bundle = compileSkillBundle(skill, {
      mode: 'hosted',
      locale: 'zh',
      apiBaseUrl: 'https://aigameskills.com/api/v1',
    });

    expect(bundle.files).toHaveLength(2);
    const skillMd = bundle.files.find((f) => f.path === 'SKILL.md');
    const scriptFile = bundle.files.find((f) => f.path === 'scripts/generate-dag.ts');

    expect(skillMd?.content).toContain('name: roguelike-dungeon-architect');
    expect(skillMd?.content).toContain('# 肉鸽地牢架构师');
    expect(skillMd?.content).toContain('Authorization: Bearer $AGS_API_KEY');
    expect(scriptFile?.content).toContain(
      "const AGS_API_BASE = process.env.AGS_API_BASE ?? 'https://aigameskills.com/api/v1';",
    );
  });

  it('compiles BYOK bundle with upstream key instructions', () => {
    const skill = createSampleSkill();
    const bundle = compileSkillBundle(skill, {
      mode: 'byok',
      locale: 'en',
    });

    const skillMd = bundle.files.find((f) => f.path === 'SKILL.md');
    const scriptFile = bundle.files.find((f) => f.path === 'scripts/generate-dag.ts');

    expect(skillMd?.content).toContain('BYOK Configuration (Manual Mode)');
    expect(scriptFile?.content).toContain('BYOK mode requires OPENAI_API_KEY or GEMINI_API_KEY');
  });

  it('emits optional attribution frontmatter and validates sourceUrl scheme', () => {
    const withAttribution = {
      ...createSampleSkill(),
      authorName: 'Cayden (@Cayden970207)',
      sourceUrl: 'https://github.com/cayden970207/nb3-pixel-scene-craft',
      license: 'MIT',
      upstreamCommit: '37dfea47b0590c6a65ceeba2c266a9c8be0c6517',
      upstreamBranch: 'main',
      upstreamPrUrl: 'https://github.com/cayden970207/nb3-pixel-scene-craft/pull/2',
    };
    expect(validateSkillDefinition(withAttribution)).toEqual([]);
    const compiled = compileSkillBundle(withAttribution, { mode: 'hosted', locale: 'en' });
    expect(compiled.files[0]?.content).toContain('author: "Cayden (@Cayden970207)"');
    expect(compiled.files[0]?.content).toContain(
      'source: "https://github.com/cayden970207/nb3-pixel-scene-craft"',
    );
    expect(compiled.files[0]?.content).toContain('license: "MIT"');
    expect(compiled.files[0]?.content).toContain(
      'upstream_commit: "37dfea47b0590c6a65ceeba2c266a9c8be0c6517"',
    );

    const badUrl = { ...createSampleSkill(), sourceUrl: 'javascript:alert(1)' };
    expect(validateSkillDefinition(badUrl).some((e) => e.includes('Invalid sourceUrl'))).toBe(true);

    const badPrUrl = { ...createSampleSkill(), upstreamPrUrl: 'ftp://example.com/pr/1' };
    expect(validateSkillDefinition(badPrUrl).some((e) => e.includes('Invalid upstreamPrUrl'))).toBe(
      true,
    );

    const badCommit = { ...createSampleSkill(), upstreamCommit: 'not-a-sha!' };
    expect(
      validateSkillDefinition(badCommit).some((e) => e.includes('Invalid upstreamCommit')),
    ).toBe(true);
  });
});
