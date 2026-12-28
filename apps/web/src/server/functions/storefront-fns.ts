import { env } from 'cloudflare:workers';
import { ensureUserWallet, getSkillBySlug, listSkillSummaries } from '@aigameskills/db';
import type {
  AiModality,
  GameEngineTag,
  SkillCategorySlug,
  SkillStatScores,
  SupportedLocale,
} from '@aigameskills/skills-spec';
import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { createUserApiKey, revokeUserApiKey } from '../auth/api-key-auth.ts';
import { getSessionUser } from '../auth/better-auth.ts';
import {
  type BillingSku,
  createCustomerPortalUrl,
  createStripeCheckoutUrl,
} from '../billing/stripe-service.ts';
import { ensureDatabaseBootstrapped } from '../bootstrap.ts';
import type { WorkerRuntimeBindings } from '../env-config.ts';

function getWorkerEnv(): WorkerRuntimeBindings {
  return env as unknown as WorkerRuntimeBindings;
}

export const getViewerContextFn = createServerFn({ method: 'GET' }).handler(async () => {
  const workerEnv = getWorkerEnv();
  await ensureDatabaseBootstrapped(workerEnv.DB);
  const request = getRequest();
  const user = await getSessionUser(request, workerEnv);
  if (!user) {
    return { user: null, wallet: null };
  }
  const wallet = await ensureUserWallet(workerEnv.DB, user.id);
  return { user, wallet };
});

export interface CatalogQueryInput {
  locale?: SupportedLocale;
  category?: SkillCategorySlug;
  engine?: GameEngineTag;
  modality?: AiModality;
  search?: string;
}

export interface CatalogSkillItem {
  id: string;
  slug: string;
  isDeprecated?: boolean;
  category: SkillCategorySlug;
  version: string;
  engines: GameEngineTag[];
  stats: SkillStatScores;
  playgroundCostMana: number;
  installCount: number;
  title: string;
  summary: string;
}

export const fetchSkillsCatalogFn = createServerFn({ method: 'GET' })
  .validator((input: CatalogQueryInput) => input)
  .handler(async ({ data }) => {
    const workerEnv = getWorkerEnv();
    await ensureDatabaseBootstrapped(workerEnv.DB);
    const locale: SupportedLocale = data?.locale === 'zh' ? 'zh' : 'en';
    const summaries = await listSkillSummaries(workerEnv.DB, {
      category: data?.category,
      engine: data?.engine,
      modality: data?.modality,
      search: data?.search,
    });
    const skills: CatalogSkillItem[] = summaries.map((s) => ({
      id: s.id,
      slug: s.slug,
      isDeprecated: s.isDeprecated || undefined,
      category: s.category,
      version: s.version,
      engines: s.engines,
      stats: s.stats,
      playgroundCostMana: s.playgroundCostMana,
      installCount: s.installCount,
      title: s.translations[locale].title,
      summary: s.translations[locale].summary,
    }));
    return { skills };
  });

export const fetchSkillDetailFn = createServerFn({ method: 'GET' })
  .validator((input: { slug: string }) => input)
  .handler(async ({ data }) => {
    const workerEnv = getWorkerEnv();
    await ensureDatabaseBootstrapped(workerEnv.DB);
    const request = getRequest();
    const [skill, user] = await Promise.all([
      getSkillBySlug(workerEnv.DB, data.slug),
      getSessionUser(request, workerEnv),
    ]);
    const wallet = user ? await ensureUserWallet(workerEnv.DB, user.id) : null;
    return {
      skill,
      isAuthenticated: Boolean(user),
      availableMana: wallet?.availableCredits ?? null,
    };
  });

export const fetchDashboardDataFn = createServerFn({ method: 'GET' }).handler(async () => {
  const workerEnv = getWorkerEnv();
  await ensureDatabaseBootstrapped(workerEnv.DB);
  const request = getRequest();
  const user = await getSessionUser(request, workerEnv);
  if (!user) {
    return {
      user: null,
      wallet: null,
      apiKeys: [],
      recentLedger: [],
      recentUsage: [],
      oauthEnabled: {
        github: Boolean(workerEnv.GITHUB_CLIENT_ID && workerEnv.GITHUB_CLIENT_SECRET),
        google: Boolean(workerEnv.GOOGLE_CLIENT_ID && workerEnv.GOOGLE_CLIENT_SECRET),
      },
    };
  }

  const wallet = await ensureUserWallet(workerEnv.DB, user.id);
  const [{ results: apiKeys }, { results: recentLedger }, { results: recentUsage }] =
    await Promise.all([
      workerEnv.DB.prepare(
        `SELECT id, name, key_prefix, last_used_at, revoked_at, created_at
         FROM api_keys
         WHERE user_id = ? AND revoked_at IS NULL
         ORDER BY created_at DESC`,
      )
        .bind(user.id)
        .all<{
          id: string;
          name: string;
          key_prefix: string;
          last_used_at: number | null;
          revoked_at: number | null;
          created_at: number;
        }>(),
      workerEnv.DB.prepare(
        `SELECT id, delta_sub, delta_topup, reason, created_at
         FROM credit_ledger
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 15`,
      )
        .bind(user.id)
        .all<{
          id: string;
          delta_sub: number;
          delta_topup: number;
          reason: string;
          created_at: number;
        }>(),
      workerEnv.DB.prepare(
        `SELECT id, skill_slug, model, modality, mana_charged, latency_ms, status, created_at
         FROM ai_usage_logs
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 15`,
      )
        .bind(user.id)
        .all<{
          id: string;
          skill_slug: string | null;
          model: string;
          modality: string;
          mana_charged: number;
          latency_ms: number;
          status: string;
          created_at: number;
        }>(),
    ]);

  return {
    user,
    wallet,
    apiKeys,
    recentLedger,
    recentUsage,
    oauthEnabled: {
      github: Boolean(workerEnv.GITHUB_CLIENT_ID && workerEnv.GITHUB_CLIENT_SECRET),
      google: Boolean(workerEnv.GOOGLE_CLIENT_ID && workerEnv.GOOGLE_CLIENT_SECRET),
    },
  };
});

export const createDashboardApiKeyFn = createServerFn({ method: 'POST' })
  .validator((input: { name: string }) => input)
  .handler(async ({ data }) => {
    const workerEnv = getWorkerEnv();
    const request = getRequest();
    const user = await getSessionUser(request, workerEnv);
    if (!user) {
      throw new Error('Unauthorized');
    }
    return createUserApiKey(workerEnv.DB, user.id, data.name);
  });

export const revokeDashboardApiKeyFn = createServerFn({ method: 'POST' })
  .validator((input: { keyId: string }) => input)
  .handler(async ({ data }) => {
    const workerEnv = getWorkerEnv();
    const request = getRequest();
    const user = await getSessionUser(request, workerEnv);
    if (!user) {
      throw new Error('Unauthorized');
    }
    const ok = await revokeUserApiKey(workerEnv.DB, user.id, data.keyId);
    return { ok };
  });

export const startStripeCheckoutFn = createServerFn({ method: 'POST' })
  .validator((input: { sku: BillingSku }) => input)
  .handler(async ({ data }) => {
    const workerEnv = getWorkerEnv();
    const request = getRequest();
    const user = await getSessionUser(request, workerEnv);
    if (!user) {
      throw new Error('Please sign in before purchasing a plan or Mana pack.');
    }
    const originUrl = new URL(request.url).origin;
    const checkoutUrl = await createStripeCheckoutUrl({
      env: workerEnv,
      userId: user.id,
      userEmail: user.email,
      sku: data.sku,
      originUrl,
    });
    return { checkoutUrl };
  });

export const openStripePortalFn = createServerFn({ method: 'POST' }).handler(async () => {
  const workerEnv = getWorkerEnv();
  const request = getRequest();
  const user = await getSessionUser(request, workerEnv);
  if (!user) {
    throw new Error('Unauthorized');
  }
  const originUrl = new URL(request.url).origin;
  const portalUrl = await createCustomerPortalUrl({
    env: workerEnv,
    d1: workerEnv.DB,
    userId: user.id,
    originUrl,
  });
  return { portalUrl };
});
