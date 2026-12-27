import type { SkillDefinition } from '@aigameskills/skills-spec';
import { ensureCategoriesSeeded, upsertSkillDefinition } from '../repository.ts';
import { PIXEL_BELT_STAGE } from './pixel-belt-stage.ts';
import { COMMUNITY_ENGINES_SKILLS } from './skills-community-engines.ts';
import { COMMUNITY_VISUALS_SKILLS } from './skills-community-visuals.ts';
import { NARRATIVE_AND_ENGINE_SKILLS } from './skills-narrative-engines.ts';
import { ROGUELIKE_AND_BALANCE_SKILLS } from './skills-roguelike-balance.ts';
import { VISUALS_AND_AUDIO_SKILLS } from './skills-visuals-audio.ts';

export const SEED_SKILLS: SkillDefinition[] = [
  ...VISUALS_AND_AUDIO_SKILLS,
  PIXEL_BELT_STAGE,
  ...COMMUNITY_VISUALS_SKILLS,
  ...ROGUELIKE_AND_BALANCE_SKILLS,
  ...NARRATIVE_AND_ENGINE_SKILLS,
  ...COMMUNITY_ENGINES_SKILLS,
];

export async function seedDatabase(d1: D1Database, nowMs = Date.now()): Promise<number> {
  await ensureCategoriesSeeded(d1);
  for (const skill of SEED_SKILLS) {
    await upsertSkillDefinition(d1, skill, nowMs);
  }
  return SEED_SKILLS.length;
}
