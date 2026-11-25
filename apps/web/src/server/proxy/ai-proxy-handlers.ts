import {
  calculateManaCharge,
  createSseUsageTapStream,
  extractUsageFromResponseJson,
  getModelPricingRule,
  resolveChatCompletionsTarget,
  UpstreamGatewayError,
} from '@aigameskills/ai-gateway';
import { releaseReservedMana, reserveMana, settleMana } from '@aigameskills/db';
import { type AuthenticatedCaller, authenticateBearerApiKey } from '../auth/api-key-auth.ts';
import { extractAiGatewayConfig, type WorkerRuntimeBindings } from '../env-config.ts';

export function jsonProxyResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      ...extraHeaders,
    },
  });
}

export async function logAiUsageRecord(
  d1: D1Database,
  entry: {
    userId: string;
    apiKeyId: string | null;
    skillSlug?: string;
    model: string;
    modality: string;
    inputTokens: number;
    outputTokens: number;
    manaCharged: number;
    latencyMs: number;
    status: string;
  },
): Promise<void> {
  await d1
    .prepare(
      `INSERT INTO ai_usage_logs
        (id, user_id, api_key_id, skill_slug, model, modality, input_tokens, output_tokens, mana_charged, latency_ms, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      `log_${crypto.randomUUID()}`,
      entry.userId,
      entry.apiKeyId,
      entry.skillSlug ?? null,
      entry.model,
      entry.modality,
      entry.inputTokens,
      entry.outputTokens,
      entry.manaCharged,
      entry.latencyMs,
      entry.status,
      Date.now(),
    )
    .run();
}

export async function handleChatCompletionsProxy(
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

  const payload = (await request.json()) as {
    model?: string;
    messages?: Array<{ role: string; content: string }>;
    stream?: boolean;
    skillSlug?: string;
  };

  const model = payload.model ?? 'gemini-2.5-flash';
  const pricing = getModelPricingRule(model);
  const requestId = crypto.randomUUID();

  const hold = await reserveMana(env.DB, {
    userId: caller.userId,
    amount: pricing.defaultReserveMana,
  });

  if (!hold.ok) {
    return jsonProxyResponse(
      {
        error: {
          message: `Insufficient Mana balance (${hold.snapshot.availableCredits} Mana remaining). Top up or upgrade at https://aigameskills.com/pricing`,
          code: 'insufficient_mana',
          availableMana: hold.snapshot.availableCredits,
        },
      },
      402,
    );
  }

  const gatewayCfg = extractAiGatewayConfig(env);

  if (gatewayCfg.devMockAi) {
    const promptPreview = payload.messages?.at(-1)?.content?.slice(0, 180) ?? 'Game system prompt';
    const mockReply = [
      `// Generated via AI Game Skills Unified Proxy (${model})`,
      `// Context: ${promptPreview}`,
      '',
      'export interface ProceduralEncounterConfig {',
      '  readonly seed: number;',
      '  readonly targetTtkSeconds: number;',
      '  readonly hitstopFrames: number;',
      '}',
      '',
      'export function buildEncounterPreset(seed: number): ProceduralEncounterConfig {',
      '  return {',
      '    seed: seed >>> 0,',
      '    targetTtkSeconds: 2.4,',
      '    hitstopFrames: 4,',
      '  };',
      '}',
    ].join('\n');

    const actualMana = 2;
    await settleMana(env.DB, {
      userId: caller.userId,
      reservedAmount: pricing.defaultReserveMana,
      actualAmount: actualMana,
      requestId,
      metadata: { model, skillSlug: payload.skillSlug, sandbox: true },
    });
    ctx.waitUntil(
      logAiUsageRecord(env.DB, {
        userId: caller.userId,
        apiKeyId: caller.apiKeyId,
        skillSlug: payload.skillSlug,
        model,
        modality: 'llm',
        inputTokens: 120,
        outputTokens: 95,
        manaCharged: actualMana,
        latencyMs: Date.now() - startedAt,
        status: 'ok',
      }),
    );

    return jsonProxyResponse({
      id: `chatcmpl_${requestId}`,
      object: 'chat.completion',
      model,
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content: mockReply },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 120, completion_tokens: 95, total_tokens: 215 },
      ags_meta: { mana_charged: actualMana },
    });
  }

  try {
    const target = resolveChatCompletionsTarget(model, gatewayCfg);
    const upstreamBody = payload.stream
      ? { ...payload, stream_options: { include_usage: true } }
      : payload;

    const upstreamRes = await fetchImpl(target.url, {
      method: 'POST',
      headers: target.headers,
      body: JSON.stringify(upstreamBody),
    });

    if (!upstreamRes.ok) {
      await releaseReservedMana(env.DB, caller.userId, pricing.defaultReserveMana);
      const errText = await upstreamRes.text();
      return jsonProxyResponse(
        {
          error: {
            message: `Upstream provider returned HTTP ${upstreamRes.status}: ${errText.slice(0, 300)}`,
            code: upstreamRes.status === 429 ? 'rate_limit_exceeded' : 'upstream_error',
          },
        },
        upstreamRes.status === 429 ? 429 : 502,
      );
    }

    if (payload.stream && upstreamRes.body) {
      const tap = createSseUsageTapStream(target.provider, (usage) => {
        const mana = calculateManaCharge(model, usage);
        ctx.waitUntil(
          Promise.all([
            settleMana(env.DB, {
              userId: caller.userId,
              reservedAmount: pricing.defaultReserveMana,
              actualAmount: mana,
              requestId,
              metadata: { model, skillSlug: payload.skillSlug, stream: true },
            }),
            logAiUsageRecord(env.DB, {
              userId: caller.userId,
              apiKeyId: caller.apiKeyId,
              skillSlug: payload.skillSlug,
              model,
              modality: 'llm',
              inputTokens: usage.inputTokens,
              outputTokens: usage.outputTokens,
              manaCharged: mana,
              latencyMs: Date.now() - startedAt,
              status: 'ok',
            }),
          ]),
        );
      });

      return new Response(upstreamRes.body.pipeThrough(tap), {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    const json = (await upstreamRes.json()) as Record<string, unknown>;
    const usage = extractUsageFromResponseJson(target.provider, json);
    const mana = calculateManaCharge(model, usage);

    await settleMana(env.DB, {
      userId: caller.userId,
      reservedAmount: pricing.defaultReserveMana,
      actualAmount: mana,
      requestId,
      metadata: { model, skillSlug: payload.skillSlug },
    });

    ctx.waitUntil(
      logAiUsageRecord(env.DB, {
        userId: caller.userId,
        apiKeyId: caller.apiKeyId,
        skillSlug: payload.skillSlug,
        model,
        modality: 'llm',
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        manaCharged: mana,
        latencyMs: Date.now() - startedAt,
        status: 'ok',
      }),
    );

    return jsonProxyResponse({
      ...json,
      ags_meta: { mana_charged: mana },
    });
  } catch (err) {
    await releaseReservedMana(env.DB, caller.userId, pricing.defaultReserveMana);
    if (err instanceof UpstreamGatewayError) {
      return jsonProxyResponse(
        { error: { message: err.message, code: 'gateway_error' } },
        err.status,
      );
    }
    return jsonProxyResponse(
      { error: { message: 'Unexpected proxy failure', code: 'internal' } },
      500,
    );
  }
}

export {
  handleImageGenerationsProxy,
  handleSkillBundleApi,
  handleSkillsCatalogApi,
  handleSubmitMediaJobProxy,
} from './media-and-skills-handlers.ts';
