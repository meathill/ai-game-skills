import { compileSkillBundle, validateSkillDefinition } from '@aigameskills/skills-spec';
import { describe, expect, it } from 'vitest';
import {
  ensureUserWallet,
  getSkillBySlug,
  grantCreditsIdempotent,
  listSkills,
  releaseReservedMana,
  reserveMana,
  SEED_SKILLS,
  seedDatabase,
  settleMana,
} from '../src/index.ts';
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
    expect(SEED_SKILLS.length).toBeGreaterThanOrEqual(16);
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
    expect(nb3Skill?.translations.en.title).toContain('NB3 Isometric Pixel Scene Craft');
    expect(nb3Skill?.translations.zh.title).toContain('NB3 等距像素场景工坊');
    expect(nb3Skill?.files).toHaveLength(16);
    expect(nb3Skill?.files.filter((f) => f.kind === 'reference')).toHaveLength(6);
    expect(nb3Skill?.files.filter((f) => f.kind === 'script')).toHaveLength(9);
    expect(nb3Skill?.files.filter((f) => f.kind === 'template')).toHaveLength(1);

    if (nb3Skill) {
      const bundle = compileSkillBundle(nb3Skill, { mode: 'byok', locale: 'en' });
      expect(bundle.files).toHaveLength(17);
      expect(bundle.files[0]?.content).toContain('author: "Cayden (@Cayden970207)"');
      expect(bundle.files[0]?.content).toContain('license: "MIT"');
    }
  });

  it('generates idempotent upsert SQL that safely syncs a single skill to D1 repeatedly', async () => {
    const nb3 = SEED_SKILLS.find((s) => s.slug === 'nb3-pixel-scene-craft');
    expect(nb3).toBeDefined();
    if (!nb3) return;

    const d1 = createInMemoryD1();
    const sql = buildIdempotentSkillUpsertSql([nb3], 1_760_000_000_000);
    await d1.exec(sql);
    await d1.exec(sql);

    const hydrated = await getSkillBySlug(d1, 'nb3-pixel-scene-craft');
    expect(hydrated?.slug).toBe('nb3-pixel-scene-craft');
    expect(hydrated?.authorName).toBe('Cayden (@Cayden970207)');
    expect(hydrated?.files).toHaveLength(16);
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
});
