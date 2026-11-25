import type { UpstreamProvider } from './usage-calculator.ts';

export interface AiGatewayEnvConfig {
  cfAccountId?: string;
  cfGatewayId?: string;
  cfAigToken?: string;
  muiApiBaseUrl?: string;
  muiApiKey?: string;
  openaiApiKey?: string;
  anthropicApiKey?: string;
  geminiApiKey?: string;
  falApiKey?: string;
  devMockAi?: boolean;
}

export interface ResolvedUpstreamTarget {
  url: string;
  headers: Record<string, string>;
  provider: UpstreamProvider;
}

export class UpstreamGatewayError extends Error {
  readonly status: number;
  readonly retryAfterSeconds?: number;

  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.name = 'UpstreamGatewayError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function resolveChatCompletionsTarget(
  model: string,
  config: AiGatewayEnvConfig,
): ResolvedUpstreamTarget {
  const isAnthropic = model.startsWith('claude-');
  const isGemini = model.startsWith('gemini-');
  const provider: UpstreamProvider = isAnthropic ? 'anthropic' : isGemini ? 'gemini' : 'openai';

  // Priority 1: Unified internal router (e.g. mui-api OpenAI-compatible endpoint)
  if (config.muiApiBaseUrl && config.muiApiKey) {
    const cleanBase = config.muiApiBaseUrl.replace(/\/+$/, '');
    return {
      url: `${cleanBase}/v1/chat/completions`,
      headers: {
        Authorization: `Bearer ${config.muiApiKey}`,
        'Content-Type': 'application/json',
      },
      provider: 'openai',
    };
  }

  // Priority 2: Cloudflare AI Gateway (strictly separating cf-aig-authorization from Authorization)
  if (config.cfAccountId && config.cfGatewayId) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (config.cfAigToken) {
      headers['cf-aig-authorization'] = `Bearer ${config.cfAigToken}`;
    }

    const upstreamKey = isAnthropic
      ? config.anthropicApiKey
      : isGemini
        ? config.geminiApiKey
        : config.openaiApiKey;

    if (!upstreamKey && !config.cfAigToken) {
      throw new UpstreamGatewayError(
        `Missing upstream credential for model "${model}" on Cloudflare AI Gateway`,
        503,
      );
    }

    if (upstreamKey) {
      headers.Authorization = `Bearer ${upstreamKey}`;
    }

    return {
      url: `https://gateway.ai.cloudflare.com/v1/${config.cfAccountId}/${config.cfGatewayId}/compat/chat/completions`,
      headers,
      provider: 'openai',
    };
  }

  // Priority 3: Direct upstream endpoints
  if (isGemini && config.geminiApiKey) {
    return {
      url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      headers: {
        Authorization: `Bearer ${config.geminiApiKey}`,
        'Content-Type': 'application/json',
      },
      provider: 'openai',
    };
  }

  if (config.openaiApiKey) {
    return {
      url: 'https://api.openai.com/v1/chat/completions',
      headers: {
        Authorization: `Bearer ${config.openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      provider: 'openai',
    };
  }

  throw new UpstreamGatewayError(
    'AI proxy upstream is not configured. Configure MUI_API_BASE_URL, Cloudflare AI Gateway, or provider API keys.',
    503,
  );
}

export interface ImageGenerationInput {
  prompt: string;
  size?: string;
  model?: string;
}

export interface ImageGenerationOutput {
  url: string;
  r2Key?: string;
  revisedPrompt: string;
}

export async function dispatchImageGeneration(
  input: ImageGenerationInput,
  config: AiGatewayEnvConfig,
  r2Bucket?: R2Bucket,
  publicAssetPrefix = '/api/v1/assets',
  fetchImpl: typeof fetch = fetch,
): Promise<ImageGenerationOutput> {
  if (config.devMockAi) {
    return {
      url: `${publicAssetPrefix}/mock-sprite-preview`,
      revisedPrompt: `[DEV_SANDBOX] ${input.prompt}`,
    };
  }

  if (!config.falApiKey) {
    throw new UpstreamGatewayError(
      'Image generation upstream key (FAL_KEY) is not configured.',
      503,
    );
  }

  const upstreamRes = await fetchImpl('https://fal.run/fal-ai/flux/schnell', {
    method: 'POST',
    headers: {
      Authorization: `Key ${config.falApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: input.prompt,
      image_size: input.size === '1024x256' ? 'landscape_16_9' : 'square_hd',
      num_images: 1,
    }),
  });

  if (upstreamRes.status === 429) {
    const retryHeader = upstreamRes.headers.get('retry-after');
    const retrySec = retryHeader ? Number.parseInt(retryHeader, 10) : 60;
    throw new UpstreamGatewayError(
      `Upstream image generator quota exhausted (429 Too Many Requests). Estimated recovery in ${retrySec}s. Please wait and retry.`,
      429,
      retrySec,
    );
  }

  if (!upstreamRes.ok) {
    throw new UpstreamGatewayError(
      `Upstream image generator returned HTTP ${upstreamRes.status}`,
      upstreamRes.status >= 500 ? 502 : upstreamRes.status,
    );
  }

  const data = (await upstreamRes.json()) as {
    images?: Array<{ url: string; content_type?: string }>;
  };
  const remoteUrl = data.images?.[0]?.url;
  if (!remoteUrl) {
    throw new UpstreamGatewayError('Upstream image generator returned empty images array', 502);
  }

  if (!r2Bucket) {
    return { url: remoteUrl, revisedPrompt: input.prompt };
  }

  const imgRes = await fetchImpl(remoteUrl);
  if (!imgRes.ok || !imgRes.body) {
    return { url: remoteUrl, revisedPrompt: input.prompt };
  }

  const r2Key = `generated/images/${Date.now()}-${crypto.randomUUID()}.png`;
  await r2Bucket.put(r2Key, imgRes.body, {
    httpMetadata: {
      contentType: data.images?.[0]?.content_type ?? 'image/png',
    },
  });

  return {
    url: `${publicAssetPrefix}/${r2Key}`,
    r2Key,
    revisedPrompt: input.prompt,
  };
}

export interface AsyncMediaJobSubmission {
  upstreamJobId: string;
  provider: 'fal';
}

export async function submitFalMediaJob(
  modality: 'audio' | 'video',
  prompt: string,
  config: AiGatewayEnvConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<AsyncMediaJobSubmission> {
  if (config.devMockAi) {
    return { upstreamJobId: `mock_${modality}_${crypto.randomUUID()}`, provider: 'fal' };
  }
  if (!config.falApiKey) {
    throw new UpstreamGatewayError(
      `Async ${modality} generation requires FAL_KEY configuration.`,
      503,
    );
  }

  const endpoint =
    modality === 'audio'
      ? 'https://queue.fal.run/fal-ai/stable-audio'
      : 'https://queue.fal.run/fal-ai/minimax/video-01';

  const res = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Key ${config.falApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt }),
  });

  if (res.status === 429) {
    throw new UpstreamGatewayError(
      `Upstream ${modality} generator returned 429 Quota Exhausted. Please wait for quota recovery.`,
      429,
    );
  }
  if (!res.ok) {
    throw new UpstreamGatewayError(`Failed to enqueue ${modality} job (${res.status})`, 502);
  }

  const payload = (await res.json()) as { request_id?: string };
  if (!payload.request_id) {
    throw new UpstreamGatewayError('Missing request_id from upstream media queue', 502);
  }

  return { upstreamJobId: payload.request_id, provider: 'fal' };
}
