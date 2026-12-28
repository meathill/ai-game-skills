import {
  dispatchImageGeneration,
  getModelPricingRule,
  submitFalMediaJob,
  UpstreamGatewayError,
} from '@aigameskills/ai-gateway';
import {
  getSkillBySlug,
  incrementSkillInstallCount,
  listSkillSummaries,
  releaseReservedMana,
  reserveMana,
  settleMana,
} from '@aigameskills/db';
import {
  compileSkillBundle,
  type SkillBundleMode,
  type SupportedLocale,
} from '@aigameskills/skills-spec';
import { type AuthenticatedCaller, authenticateBearerApiKey } from '../auth/api-key-auth.ts';
import { extractAiGatewayConfig, type WorkerRuntimeBindings } from '../env-config.ts';
import { jsonProxyResponse, logAiUsageRecord } from './ai-proxy-handlers.ts';

export async function handleImageGenerationsProxy(
  request: Request,
  env: WorkerRuntimeBindings,
  ctx: Pick<ExecutionContext, 'waitUntil'>,
  sessionCaller?: AuthenticatedCaller | null,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const startedAt = Date.now();
  const caller =
    sessionCaller ?? (await authenticateBearerApiKey(env.DB, request.headers.get('Authorization')));

  if (!caller) {
    return jsonProxyResponse(
      { error: { message: 'Missing or invalid AGS_API_KEY Bearer token', code: 'unauthorized' } },
      401,
    );
  }

  const body = (await request.json()) as {
    prompt?: string;
    size?: string;
    skillSlug?: string;
  };
  if (!body.prompt?.trim()) {
    return jsonProxyResponse(
      { error: { message: 'Prompt is required', code: 'bad_request' } },
      400,
    );
  }

  const flatCost = getModelPricingRule('pixel-sprite-flux').defaultReserveMana;
  const requestId = crypto.randomUUID();
  const hold = await reserveMana(env.DB, { userId: caller.userId, amount: flatCost });
  if (!hold.ok) {
    return jsonProxyResponse(
      {
        error: {
          message: `Insufficient Mana (${hold.snapshot.availableCredits} available, ${flatCost} required).`,
          code: 'insufficient_mana',
        },
      },
      402,
    );
  }

  try {
    const output = await dispatchImageGeneration(
      { prompt: body.prompt, size: body.size },
      extractAiGatewayConfig(env),
      env.BUCKET,
      '/api/v1/assets',
      fetchImpl,
    );

    await settleMana(env.DB, {
      userId: caller.userId,
      reservedAmount: flatCost,
      actualAmount: flatCost,
      requestId,
      metadata: { modality: 'image', skillSlug: body.skillSlug, r2Key: output.r2Key },
    });

    ctx.waitUntil(
      logAiUsageRecord(env.DB, {
        userId: caller.userId,
        apiKeyId: caller.apiKeyId,
        skillSlug: body.skillSlug,
        model: 'pixel-sprite-flux',
        modality: 'image',
        inputTokens: 0,
        outputTokens: 0,
        manaCharged: flatCost,
        latencyMs: Date.now() - startedAt,
        status: 'ok',
      }),
    );

    return jsonProxyResponse({
      created: Math.floor(Date.now() / 1000),
      data: [{ url: output.url, revised_prompt: output.revisedPrompt }],
      ags_meta: { mana_charged: flatCost },
    });
  } catch (err) {
    await releaseReservedMana(env.DB, caller.userId, flatCost);
    if (err instanceof UpstreamGatewayError) {
      return jsonProxyResponse(
        {
          error: {
            message: err.message,
            code: err.status === 429 ? 'quota_exhausted' : 'upstream_error',
            retryAfterSeconds: err.retryAfterSeconds,
          },
        },
        err.status,
      );
    }
    return jsonProxyResponse(
      { error: { message: 'Image generation failed', code: 'internal' } },
      500,
    );
  }
}

export async function handleSubmitMediaJobProxy(
  request: Request,
  env: WorkerRuntimeBindings,
  sessionCaller?: AuthenticatedCaller | null,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const caller =
    sessionCaller ?? (await authenticateBearerApiKey(env.DB, request.headers.get('Authorization')));
  if (!caller) {
    return jsonProxyResponse({ error: { message: 'Unauthorized', code: 'unauthorized' } }, 401);
  }

  const body = (await request.json()) as {
    modality?: 'audio' | 'video';
    prompt?: string;
    skillSlug?: string;
  };

  const modality = body.modality === 'video' ? 'video' : 'audio';
  const prompt = body.prompt?.trim();
  if (!prompt) {
    return jsonProxyResponse(
      { error: { message: 'Prompt is required', code: 'bad_request' } },
      400,
    );
  }

  const modelKey = modality === 'video' ? 'video-preview-v1' : 'sfx-synth-v1';
  const reserveCost = getModelPricingRule(modelKey).defaultReserveMana;

  const hold = await reserveMana(env.DB, { userId: caller.userId, amount: reserveCost });
  if (!hold.ok) {
    return jsonProxyResponse(
      { error: { message: 'Insufficient Mana for media job', code: 'insufficient_mana' } },
      402,
    );
  }

  try {
    const submission = await submitFalMediaJob(
      modality,
      prompt,
      extractAiGatewayConfig(env),
      fetchImpl,
    );
    const jobId = `job_${crypto.randomUUID()}`;
    const now = Date.now();

    await env.DB.prepare(
      `INSERT INTO ai_jobs
        (id, user_id, skill_slug, modality, provider, upstream_job_id, status, reserved_mana, input_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'queued', ?, ?, ?, ?)`,
    )
      .bind(
        jobId,
        caller.userId,
        body.skillSlug ?? null,
        modality,
        submission.provider,
        submission.upstreamJobId,
        reserveCost,
        JSON.stringify({ prompt }),
        now,
        now,
      )
      .run();

    return jsonProxyResponse({ jobId, status: 'queued', reservedMana: reserveCost }, 202);
  } catch (err) {
    await releaseReservedMana(env.DB, caller.userId, reserveCost);
    if (err instanceof UpstreamGatewayError) {
      return jsonProxyResponse({ error: { message: err.message } }, err.status);
    }
    return jsonProxyResponse({ error: { message: 'Failed to submit job' } }, 500);
  }
}

export async function handleSkillsCatalogApi(
  request: Request,
  env: WorkerRuntimeBindings,
): Promise<Response> {
  const url = new URL(request.url);
  const locale: SupportedLocale = url.searchParams.get('locale') === 'zh' ? 'zh' : 'en';
  const categoryParam = url.searchParams.get('category') ?? undefined;

  const skills = await listSkillSummaries(env.DB, {
    category: categoryParam as never,
  });

  return jsonProxyResponse({
    skills: skills.map((s) => ({
      slug: s.slug,
      isDeprecated: s.isDeprecated,
      version: s.version,
      category: s.category,
      engines: s.engines,
      modalities: s.modalities,
      stats: s.stats,
      installCount: s.installCount,
      title: s.translations[locale].title,
      summary: s.translations[locale].summary,
    })),
  });
}

export async function handleSkillBundleApi(
  request: Request,
  env: WorkerRuntimeBindings,
  slug: string,
  ctx: Pick<ExecutionContext, 'waitUntil'>,
): Promise<Response> {
  const url = new URL(request.url);
  const locale: SupportedLocale = url.searchParams.get('locale') === 'zh' ? 'zh' : 'en';
  const requestedMode = url.searchParams.get('mode');
  const caller = await authenticateBearerApiKey(env.DB, request.headers.get('Authorization'));

  const mode: SkillBundleMode =
    requestedMode === 'byok' ? 'byok' : caller || requestedMode === 'hosted' ? 'hosted' : 'byok';

  const skill = await getSkillBySlug(env.DB, slug);
  if (!skill) {
    return jsonProxyResponse({ error: { message: `Skill "${slug}" not found` } }, 404);
  }

  const origin = env.SITE_URL ?? new URL(request.url).origin;
  const bundle = compileSkillBundle(skill, {
    mode,
    locale,
    apiBaseUrl: `${origin.replace(/\/+$/, '')}/api/v1`,
  });

  ctx.waitUntil(incrementSkillInstallCount(env.DB, slug));
  return jsonProxyResponse(bundle);
}
