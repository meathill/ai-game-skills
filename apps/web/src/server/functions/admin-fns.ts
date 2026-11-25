import { env } from 'cloudflare:workers';
import {
  getSkillBySlug,
  grantCreditsIdempotent,
  listSkills,
  upsertSkillDefinition,
} from '@aigameskills/db';
import { type SkillDefinition, validateSkillDefinition } from '@aigameskills/skills-spec';
import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { verifyCloudflareAccessRequest } from '../auth/cloudflare-access.ts';
import { ensureDatabaseBootstrapped } from '../bootstrap.ts';
import { extractAccessConfig, type WorkerRuntimeBindings } from '../env-config.ts';

function getWorkerEnv(): WorkerRuntimeBindings {
  return env as unknown as WorkerRuntimeBindings;
}

async function requireZeroTrustAdmin() {
  const workerEnv = getWorkerEnv();
  await ensureDatabaseBootstrapped(workerEnv.DB);
  const request = getRequest();
  const admin = await verifyCloudflareAccessRequest(request, extractAccessConfig(workerEnv));
  return { workerEnv, admin };
}

export const getAdminIdentityFn = createServerFn({ method: 'GET' }).handler(async () => {
  const { admin } = await requireZeroTrustAdmin();
  return admin;
});

export const fetchAdminOverviewFn = createServerFn({ method: 'GET' }).handler(async () => {
  const { workerEnv, admin } = await requireZeroTrustAdmin();

  const [skillsCountRow, usersCountRow, subsCountRow, manaTodayRow, { results: recentLogs }] =
    await Promise.all([
      workerEnv.DB.prepare('SELECT COUNT(*) AS cnt FROM skills').first<{ cnt: number }>(),
      workerEnv.DB.prepare('SELECT COUNT(*) AS cnt FROM users').first<{ cnt: number }>(),
      workerEnv.DB.prepare(
        "SELECT COUNT(*) AS cnt FROM subscriptions WHERE status = 'active'",
      ).first<{ cnt: number }>(),
      workerEnv.DB.prepare(
        'SELECT COALESCE(SUM(mana_charged), 0) AS total_mana, COUNT(*) AS req_count FROM ai_usage_logs WHERE created_at >= ?',
      )
        .bind(Date.now() - 86_400_000)
        .first<{ total_mana: number; req_count: number }>(),
      workerEnv.DB.prepare(
        `SELECT id, user_id, skill_slug, model, modality, mana_charged, latency_ms, status, created_at
         FROM ai_usage_logs
         ORDER BY created_at DESC
         LIMIT 20`,
      ).all<{
        id: string;
        user_id: string;
        skill_slug: string | null;
        model: string;
        modality: string;
        mana_charged: number;
        latency_ms: number;
        status: string;
        created_at: number;
      }>(),
    ]);

  const topSkills = await listSkills(workerEnv.DB, { includeDrafts: true });

  return {
    admin,
    metrics: {
      totalSkills: skillsCountRow?.cnt ?? 0,
      totalUsers: usersCountRow?.cnt ?? 0,
      activeSubscriptions: subsCountRow?.cnt ?? 0,
      manaSpent24h: manaTodayRow?.total_mana ?? 0,
      proxyRequests24h: manaTodayRow?.req_count ?? 0,
    },
    topSkills: topSkills.slice(0, 8),
    recentLogs,
  };
});

export const fetchAdminSkillsListFn = createServerFn({ method: 'GET' }).handler(async () => {
  const { workerEnv } = await requireZeroTrustAdmin();
  const skills = await listSkills(workerEnv.DB, { includeDrafts: true });
  return { skills };
});

export const fetchAdminSkillBySlugFn = createServerFn({ method: 'GET' })
  .validator((input: { slug: string }) => input)
  .handler(async ({ data }) => {
    const { workerEnv } = await requireZeroTrustAdmin();
    if (data.slug === 'new') {
      return { skill: null };
    }
    const skill = await getSkillBySlug(workerEnv.DB, data.slug, true);
    return { skill };
  });

export const saveAdminSkillFn = createServerFn({ method: 'POST' })
  .validator((input: { skill: SkillDefinition }) => input)
  .handler(async ({ data }) => {
    const { workerEnv } = await requireZeroTrustAdmin();
    const errors = validateSkillDefinition(data.skill);
    if (errors.length > 0) {
      throw new Error(`Validation failed: ${errors.join('; ')}`);
    }
    await upsertSkillDefinition(workerEnv.DB, data.skill);
    return { ok: true, slug: data.skill.slug };
  });

export const fetchAdminUsersFn = createServerFn({ method: 'GET' }).handler(async () => {
  const { workerEnv } = await requireZeroTrustAdmin();
  const { results } = await workerEnv.DB.prepare(
    `SELECT u.id, u.name, u.email, u.created_at,
            COALESCE(w.sub_credits, 0) AS sub_credits,
            COALESCE(w.topup_credits, 0) AS topup_credits,
            COALESCE(w.plan_tier, 'free') AS plan_tier
     FROM users u
     LEFT JOIN credit_wallets w ON w.user_id = u.id
     ORDER BY u.created_at DESC
     LIMIT 100`,
  ).all<{
    id: string;
    name: string;
    email: string;
    created_at: number;
    sub_credits: number;
    topup_credits: number;
    plan_tier: string;
  }>();

  return { users: results };
});

export const adjustUserManaAdminFn = createServerFn({ method: 'POST' })
  .validator((input: { userId: string; topupDelta: number; note: string }) => input)
  .handler(async ({ data }) => {
    const { workerEnv, admin } = await requireZeroTrustAdmin();
    const res = await grantCreditsIdempotent(workerEnv.DB, {
      userId: data.userId,
      referenceId: `admin_adj:${crypto.randomUUID()}`,
      reason: 'admin_adjust',
      topupCreditsDelta: data.topupDelta,
      metadata: { byAdmin: admin.email, note: data.note },
    });
    return { snapshot: res.snapshot };
  });
