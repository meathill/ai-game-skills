import {
  getSkillBySlug,
  grantCreditsIdempotent,
  listSkills,
  upsertSkillDefinition,
} from '@aigameskills/db';
import { type SkillDefinition, validateSkillDefinition } from '@aigameskills/skills-spec';
import type { VerifiedAdminIdentity } from './auth/cloudflare-access.ts';
import type { WorkerRuntimeBindings } from './env-config.ts';

export async function buildAdminOverviewPayload(
  env: WorkerRuntimeBindings,
  admin: VerifiedAdminIdentity,
) {
  const [skillsCountRow, usersCountRow, subsCountRow, manaTodayRow, { results: recentLogs }] =
    await Promise.all([
      env.DB.prepare('SELECT COUNT(*) AS cnt FROM skills').first<{ cnt: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS cnt FROM users').first<{ cnt: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS cnt FROM subscriptions WHERE status = 'active'").first<{
        cnt: number;
      }>(),
      env.DB.prepare(
        'SELECT COALESCE(SUM(mana_charged), 0) AS total_mana, COUNT(*) AS req_count FROM ai_usage_logs WHERE created_at >= ?',
      )
        .bind(Date.now() - 86_400_000)
        .first<{ total_mana: number; req_count: number }>(),
      env.DB.prepare(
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

  const topSkills = await listSkills(env.DB, { includeDrafts: true });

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
}

export async function buildAdminUsersPayload(env: WorkerRuntimeBindings) {
  const { results } = await env.DB.prepare(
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
}

export async function handleAdminSubpathApi(
  request: Request,
  env: WorkerRuntimeBindings,
  admin: VerifiedAdminIdentity,
): Promise<Response> {
  const url = new URL(request.url);
  const subPath = url.pathname.slice('/admin/api'.length);

  if (subPath === '/identity' && request.method === 'GET') {
    return Response.json(admin);
  }

  if (subPath === '/overview' && request.method === 'GET') {
    return Response.json(await buildAdminOverviewPayload(env, admin));
  }

  if (subPath === '/skills' && request.method === 'GET') {
    const skills = await listSkills(env.DB, { includeDrafts: true });
    return Response.json({ skills });
  }

  if (subPath === '/skills' && request.method === 'POST') {
    const body = (await request.json()) as { skill: SkillDefinition };
    const errors = validateSkillDefinition(body.skill);
    if (errors.length > 0) {
      return Response.json({ error: `Validation failed: ${errors.join('; ')}` }, { status: 400 });
    }
    const published = await env.DB.prepare(
      "SELECT slug FROM skills WHERE (id=? OR slug=?) AND status='published'",
    )
      .bind(body.skill.id, body.skill.slug)
      .first<string>('slug');
    if (published && (body.skill.slug !== published || body.skill.status !== 'published'))
      return Response.json(
        { error: 'Keep published slug and status. Use Deprecated instead.' },
        { status: 409 },
      );
    await upsertSkillDefinition(env.DB, body.skill);
    return Response.json({ ok: true, slug: body.skill.slug });
  }

  if (subPath.startsWith('/skills/') && request.method === 'GET') {
    const slug = decodeURIComponent(subPath.slice('/skills/'.length));
    if (slug === 'new') {
      return Response.json({ skill: null });
    }
    const skill = await getSkillBySlug(env.DB, slug, true);
    return Response.json({ skill });
  }

  if (subPath === '/users' && request.method === 'GET') {
    return Response.json(await buildAdminUsersPayload(env));
  }

  if (subPath === '/users/mana' && request.method === 'POST') {
    const body = (await request.json()) as {
      userId: string;
      topupDelta: number;
      note: string;
    };
    const res = await grantCreditsIdempotent(env.DB, {
      userId: body.userId,
      referenceId: `admin_adj:${crypto.randomUUID()}`,
      reason: 'admin_adjust',
      topupCreditsDelta: body.topupDelta,
      metadata: { byAdmin: admin.email, note: body.note },
    });
    return Response.json({ snapshot: res.snapshot });
  }

  return Response.json({ error: 'Not found' }, { status: 404 });
}
