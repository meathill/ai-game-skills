import { compileSkillBundle, validateSkillDefinition } from '@aigameskills/skills-spec';
import { describe, expect, it } from 'vitest';
import {
  ensureUserWallet,
  getSkillBySlug,
  grantCreditsIdempotent,
  listPublishedSkillSitemapEntries,
  listSkillSummaries,
  listSkills,
  releaseReservedMana,
  reserveMana,
  SEED_SKILLS,
  seedDatabase,
  settleMana,
} from '../src/index.ts';
import { GAMEDEV_CRAFT_UPSTREAM_META } from '../src/seed/assets/gamedev-craft-files.ts';
import { NB3_PIXEL_SCENE_CRAFT_UPSTREAM_META } from '../src/seed/assets/nb3-pixel-scene-craft-files.ts';
import { buildIdempotentSkillUpsertSql } from '../src/seed/export-upsert-sql.ts';
import { createInMemoryD1 } from './d1-mock.ts';

async function insertTestUser(d1: D1Database, userId: string): Promise<void> {
  const now = 1_760_000_000_000;
  await d1
    .prepare(
      'INSERT INTO users (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)',
    )
    .bind(userId, 'Indie Dev', `${userId}@example.com`, now, now)
    .run();
}

describe('@aigameskills/db dual-bucket Mana ledger & CMS seed', () => {
  it('validates all pre-built and community game dev skills and seeds D1 cleanly', async () => {
    expect(SEED_SKILLS.length).toBeGreaterThanOrEqual(17);
    for (const skill of SEED_SKILLS) {
      expect(validateSkillDefinition(skill)).toEqual([]);
    }

    const d1 = createInMemoryD1();
    const count = await seedDatabase(d1);
    expect(count).toBe(SEED_SKILLS.length);

    const roguelikeSkills = await listSkills(d1, { category: 'roguelike' });
    expect(roguelikeSkills).toHaveLength(2);

    const godotSkill = await getSkillBySlug(d1, 'godot4-gdscript-idioms');
    expect(godotSkill?.translations.zh.title).toContain('Godot 4.x');

    const nb3Skill = await getSkillBySlug(d1, 'nb3-pixel-scene-craft');
    expect(nb3Skill).not.toBeNull();
    expect(nb3Skill?.authorName).toBe('Cayden (@Cayden970207)');
    expect(nb3Skill?.sourceUrl).toBe('https://github.com/cayden970207/nb3-pixel-scene-craft');
    expect(nb3Skill?.license).toBe('MIT');
    expect(nb3Skill?.upstreamCommit).toBe(NB3_PIXEL_SCENE_CRAFT_UPSTREAM_META.upstreamCommit);
    expect(nb3Skill?.upstreamBranch).toBe(NB3_PIXEL_SCENE_CRAFT_UPSTREAM_META.upstreamBranch);
    expect(nb3Skill?.upstreamPrUrl).toBe(NB3_PIXEL_SCENE_CRAFT_UPSTREAM_META.upstreamPrUrl);
    expect(nb3Skill?.upstreamSyncedAt).toBe(NB3_PIXEL_SCENE_CRAFT_UPSTREAM_META.upstreamSyncedAt);
    expect(nb3Skill?.translations.en.title).toContain('NB3 Isometric Pixel Scene Craft');
    expect(nb3Skill?.translations.zh.title).toContain('NB3 等距像素场景工坊');
    expect(nb3Skill?.files).toHaveLength(17);
    expect(nb3Skill?.files.some((f) => f.path === 'LICENSE' && f.kind === 'reference')).toBe(true);
    expect(nb3Skill?.files.filter((f) => f.kind === 'reference')).toHaveLength(7);
    expect(nb3Skill?.files.filter((f) => f.kind === 'script')).toHaveLength(9);
    expect(nb3Skill?.files.filter((f) => f.kind === 'template')).toHaveLength(1);

    const gamedevCraft = await getSkillBySlug(d1, 'gamedev-craft');
    expect(gamedevCraft).not.toBeNull();
    expect(gamedevCraft?.category).toBe('engines');
    expect(gamedevCraft?.authorName).toBe('Nemanja Dragun (@nemanjadragun)');
    expect(gamedevCraft?.sourceUrl).toBe('https://github.com/ndragun92/gamedev-craft');
    expect(gamedevCraft?.license).toBe('MIT');
    expect(gamedevCraft?.upstreamCommit).toBe(GAMEDEV_CRAFT_UPSTREAM_META.upstreamCommit);
    expect(gamedevCraft?.upstreamBranch).toBe(GAMEDEV_CRAFT_UPSTREAM_META.upstreamBranch);
    expect(gamedevCraft?.files).toHaveLength(26);
    expect(gamedevCraft?.files.some((f) => f.path === 'LICENSE' && f.kind === 'reference')).toBe(
      true,
    );
    expect(gamedevCraft?.files.some((f) => f.path === 'skills/gamedev-craft-audit/SKILL.md')).toBe(
      true,
    );
    if (gamedevCraft) {
      const gdcBundle = compileSkillBundle(gamedevCraft, { mode: 'byok', locale: 'en' });
      expect(gdcBundle.files).toHaveLength(27);
      expect(gdcBundle.files[0]?.content).toContain(
        `upstream_commit: "${GAMEDEV_CRAFT_UPSTREAM_META.upstreamCommit}"`,
      );
    }

    if (nb3Skill) {
      const bundle = compileSkillBundle(nb3Skill, { mode: 'byok', locale: 'en' });
      expect(bundle.files).toHaveLength(18);
      expect(bundle.files.some((f) => f.path === 'LICENSE')).toBe(true);
      expect(bundle.files[0]?.content).toContain('author: "Cayden (@Cayden970207)"');
      expect(bundle.files[0]?.content).toContain('license: "MIT"');
      expect(bundle.files[0]?.content).toContain(
        `upstream_commit: "${NB3_PIXEL_SCENE_CRAFT_UPSTREAM_META.upstreamCommit}"`,
      );
    }
  });

  it('generates safe insert-missing-only SQL by default and supports explicit overwrite mode', async () => {
    const nb3 = SEED_SKILLS.find((s) => s.slug === 'nb3-pixel-scene-craft');
    const godot = SEED_SKILLS.find((s) => s.slug === 'godot4-gdscript-idioms');
    expect(nb3).toBeDefined();
    expect(godot).toBeDefined();
    if (!nb3 || !godot) return;

    const d1 = createInMemoryD1();

    // 1. Seed only nb3 initially via default mode
    const initialSql = buildIdempotentSkillUpsertSql([nb3], { nowMs: 1_760_000_000_000 });
    await d1.exec(initialSql);

    // Simulate manual/admin edits to nb3 metadata, translation, and files
    await d1
      .prepare("UPDATE skills SET version = '9.9.9-admin' WHERE slug = 'nb3-pixel-scene-craft'")
      .run();
    await d1
      .prepare(
        "UPDATE skill_translations SET title = 'Admin Custom Title' WHERE locale = 'en' AND skill_id = (SELECT id FROM skills WHERE slug = 'nb3-pixel-scene-craft')",
      )
      .run();
    await d1
      .prepare(
        "DELETE FROM skill_files WHERE path = 'LICENSE' AND skill_id = (SELECT id FROM skills WHERE slug = 'nb3-pixel-scene-craft')",
      )
      .run();

    // 2. Run default insert-missing-only sync for [nb3, godot]:
    //    - nb3's manual edits MUST be preserved
    //    - missing godot skill MUST be inserted
    const defaultSyncSql = buildIdempotentSkillUpsertSql([nb3, godot], {
      nowMs: 1_760_000_060_000,
    });
    await d1.exec(defaultSyncSql);

    const preservedNb3 = await getSkillBySlug(d1, 'nb3-pixel-scene-craft');
    expect(preservedNb3?.version).toBe('9.9.9-admin');
    expect(preservedNb3?.translations.en.title).toBe('Admin Custom Title');
    expect(preservedNb3?.files).toHaveLength(16);

    const insertedGodot = await getSkillBySlug(d1, 'godot4-gdscript-idioms');
    expect(insertedGodot?.slug).toBe('godot4-gdscript-idioms');

    // 3. Run explicit --overwrite sync for [nb3]:
    //    - nb3 version, translation, and all 17 files (including LICENSE) MUST be restored
    const overwriteSql = buildIdempotentSkillUpsertSql([nb3], {
      overwrite: true,
      nowMs: 1_760_000_120_000,
    });
    await d1.exec(overwriteSql);

    const overwrittenNb3 = await getSkillBySlug(d1, 'nb3-pixel-scene-craft');
    expect(overwrittenNb3?.version).toBe('6.2.0');
    expect(overwrittenNb3?.translations.en.title).toContain('NB3 Isometric Pixel Scene Craft');
    expect(overwrittenNb3?.files).toHaveLength(17);
    expect(overwrittenNb3?.files.some((f) => f.path === 'LICENSE')).toBe(true);
    expect(overwrittenNb3?.upstreamCommit).toBe(NB3_PIXEL_SCENE_CRAFT_UPSTREAM_META.upstreamCommit);
    expect(overwrittenNb3?.upstreamPrUrl).toBe(NB3_PIXEL_SCENE_CRAFT_UPSTREAM_META.upstreamPrUrl);
  });

  it('spends active subscription Mana first, then spills over into permanent top-up Mana', async () => {
    const d1 = createInMemoryD1();
    const now = 1_760_000_000_000;
    await insertTestUser(d1, 'u_1');

    const initial = await ensureUserWallet(d1, 'u_1', 50, now);
    expect(initial.availableCredits).toBe(50);

    // Grant Pro subscription (100 sub credits expiring in 30d) + Top-up (200 permanent credits)
    await grantCreditsIdempotent(d1, {
      userId: 'u_1',
      referenceId: 'evt_sub_001',
      reason: 'sub_grant',
      subCreditsReset: 100,
      subExpiresAt: now + 30 * 86_400_000,
      planTier: 'pro_monthly',
      nowMs: now,
    });
    const afterTopup = await grantCreditsIdempotent(d1, {
      userId: 'u_1',
      referenceId: 'evt_topup_001',
      reason: 'topup_grant',
      topupCreditsDelta: 200,
      nowMs: now,
    });
    expect(afterTopup.snapshot.availableCredits).toBe(300);

    // Duplicate Stripe webhook event must be ignored idempotently
    const replay = await grantCreditsIdempotent(d1, {
      userId: 'u_1',
      referenceId: 'evt_topup_001',
      reason: 'topup_grant',
      topupCreditsDelta: 200,
      nowMs: now,
    });
    expect(replay.applied).toBe(false);
    expect(replay.snapshot.availableCredits).toBe(300);

    // Reserve 140 Mana, settle actual 130 Mana -> should consume all 100 sub_credits + 30 topup_credits
    const reservation = await reserveMana(d1, { userId: 'u_1', amount: 140, nowMs: now });
    expect(reservation.ok).toBe(true);
    expect(reservation.snapshot.availableCredits).toBe(160);

    const settled = await settleMana(d1, {
      userId: 'u_1',
      reservedAmount: 140,
      actualAmount: 130,
      requestId: 'req_001',
      nowMs: now,
    });
    expect(settled.subCredits).toBe(0);
    expect(settled.topupCredits).toBe(170);
    expect(settled.reservedCredits).toBe(0);
    expect(settled.availableCredits).toBe(170);
  });

  it('ignores expired subscription credits, blocks overdraft, and releases holds on upstream failure', async () => {
    const d1 = createInMemoryD1();
    const now = 1_760_000_000_000;
    await insertTestUser(d1, 'u_2');

    await grantCreditsIdempotent(d1, {
      userId: 'u_2',
      referenceId: 'evt_sub_exp',
      reason: 'sub_grant',
      subCreditsReset: 500,
      subExpiresAt: now - 1000, // already expired!
      topupCreditsDelta: 25,
      planTier: 'pro_monthly',
      nowMs: now,
    });

    // Attempt to reserve 30 Mana when only 25 non-expired topup Mana exist -> must fail (ok: false)
    const denied = await reserveMana(d1, { userId: 'u_2', amount: 30, nowMs: now });
    expect(denied.ok).toBe(false);
    expect(denied.snapshot.availableCredits).toBe(25);

    // Reserve 20 Mana, then simulate upstream 429 release -> full 25 available again
    const held = await reserveMana(d1, { userId: 'u_2', amount: 20, nowMs: now });
    expect(held.ok).toBe(true);
    expect(held.snapshot.availableCredits).toBe(5);

    await releaseReservedMana(d1, 'u_2', 20, now);
    const recheck = await ensureUserWallet(d1, 'u_2', 50, now);
    expect(recheck.availableCredits).toBe(25);
  });

  it('returns lightweight skill summaries without markdown/files and filters accurately', async () => {
    const d1 = createInMemoryD1();
    await seedDatabase(d1);

    const summaries = await listSkillSummaries(d1);
    expect(summaries.length).toBe(SEED_SKILLS.length);

    const nb3 = summaries.find((s) => s.slug === 'nb3-pixel-scene-craft');
    expect(nb3).toBeDefined();
    expect(nb3?.fileCount).toBe(17);
    expect(typeof nb3?.updatedAt).toBe('number');
    expect('files' in (nb3 ?? {})).toBe(false);
    expect('skillMarkdown' in (nb3?.translations.en ?? {})).toBe(false);
    expect('skillMarkdown' in (nb3?.translations.zh ?? {})).toBe(false);
    expect('playgroundPromptTemplate' in (nb3?.translations.en ?? {})).toBe(false);

    const byCategory = await listSkillSummaries(d1, { category: 'roguelike' });
    expect(byCategory).toHaveLength(2);
    expect(byCategory.every((s) => s.category === 'roguelike')).toBe(true);

    const byEngine = await listSkillSummaries(d1, { engine: 'godot4' });
    expect(byEngine.length).toBeGreaterThan(0);
    expect(byEngine.every((s) => s.engines.includes('godot4'))).toBe(true);

    const byModality = await listSkillSummaries(d1, { modality: 'image' });
    expect(byModality.length).toBeGreaterThan(0);
    expect(byModality.every((s) => s.modalities.includes('image'))).toBe(true);

    const bySearch = await listSkillSummaries(d1, { search: '等距像素' });
    expect(bySearch.some((s) => s.slug === 'nb3-pixel-scene-craft')).toBe(true);

    await d1.prepare("UPDATE skills SET status = 'draft' WHERE slug = 'gamedev-craft'").run();

    const publishedSummaries = await listSkillSummaries(d1);
    expect(publishedSummaries.some((s) => s.slug === 'gamedev-craft')).toBe(false);

    const sitemapEntries = await listPublishedSkillSitemapEntries(d1);
    expect(sitemapEntries).toHaveLength(SEED_SKILLS.length - 1);
    expect(sitemapEntries.some((entry) => entry.slug === 'gamedev-craft')).toBe(false);
    expect(sitemapEntries.every((entry) => typeof entry.updatedAt === 'number')).toBe(true);
  });
});
