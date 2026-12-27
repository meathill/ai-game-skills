import { compileSkillBundle } from '@aigameskills/skills-spec';
import { describe, expect, it } from 'vitest';
import { SEED_SKILLS } from '../src/seed/index.ts';

describe('夜袭素材从公开安装包到游戏', () => {
  for (const mode of ['hosted', 'byok'] as const) {
    it(mode + ' 角色说明中的切帧文件可用，安装不依赖未发布的 npm 包', () => {
      const skill = SEED_SKILLS.find((s) => s.slug === 'pixel-sprite-animator')!;
      const bundle = compileSkillBundle(skill, { mode, locale: 'zh' });
      expect(bundle.files.map((f) => f.path)).toContain('scripts/slice-spritesheet.ts');
      expect(JSON.stringify(bundle)).not.toContain('npx aigameskills ');
      const script = bundle.files.find(
        (f) => f.path === 'scripts/generate-spritesheet.ts',
      )!.content;
      if (mode === 'byok') expect(script).not.toMatch(/\bAGS_API_(KEY|BASE)\b/);
    });
  }
  it('横版场景有中英说明与可替换的场景输入', () => {
    const skill = SEED_SKILLS.find((s) => s.slug === 'pixel-belt-stage');
    expect(skill?.playgroundModelClass).toBe('image');
    for (const locale of ['en', 'zh'] as const) {
      expect(skill?.translations[locale].playgroundPromptTemplate).toContain('{{input}}');
    }
  });
});
