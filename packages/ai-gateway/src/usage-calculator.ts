export type UpstreamProvider = 'openai' | 'anthropic' | 'gemini' | 'fal';

export interface ExtractedTokenUsage {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
}

export interface ModelPricingRule {
  provider: UpstreamProvider;
  modality: 'llm' | 'image' | 'audio' | 'video';
  manaPer1kInput?: number;
  manaPer1kOutput?: number;
  flatManaPerAsset?: number;
  defaultReserveMana: number;
}

export const MODEL_PRICING_RULES: Record<string, ModelPricingRule> = {
  'gemini-2.5-flash': {
    provider: 'gemini',
    modality: 'llm',
    manaPer1kInput: 0.2,
    manaPer1kOutput: 0.8,
    defaultReserveMana: 5,
  },
  'gemini-2.5-pro': {
    provider: 'gemini',
    modality: 'llm',
    manaPer1kInput: 1.2,
    manaPer1kOutput: 4.5,
    defaultReserveMana: 15,
  },
  'gpt-5-mini': {
    provider: 'openai',
    modality: 'llm',
    manaPer1kInput: 0.3,
    manaPer1kOutput: 1.2,
    defaultReserveMana: 6,
  },
  'claude-sonnet-4-5': {
    provider: 'anthropic',
    modality: 'llm',
    manaPer1kInput: 2.0,
    manaPer1kOutput: 8.0,
    defaultReserveMana: 20,
  },
  'pixel-sprite-flux': {
    provider: 'fal',
    modality: 'image',
    flatManaPerAsset: 8,
    defaultReserveMana: 8,
  },
  'sfx-synth-v1': {
    provider: 'fal',
    modality: 'audio',
    flatManaPerAsset: 10,
    defaultReserveMana: 10,
  },
  'video-preview-v1': {
    provider: 'fal',
    modality: 'video',
    flatManaPerAsset: 40,
    defaultReserveMana: 40,
  },
};

const FALLBACK_LLM_RULE: ModelPricingRule = {
  provider: 'openai',
  modality: 'llm',
  manaPer1kInput: 0.5,
  manaPer1kOutput: 2.0,
  defaultReserveMana: 8,
};

export function getModelPricingRule(model: string): ModelPricingRule {
  return MODEL_PRICING_RULES[model] ?? FALLBACK_LLM_RULE;
}

export function calculateManaCharge(
  model: string,
  usage: ExtractedTokenUsage,
  assetCount = 1,
): number {
  const rule = getModelPricingRule(model);
  if (rule.flatManaPerAsset !== undefined) {
    return Math.max(1, Math.ceil(rule.flatManaPerAsset * Math.max(1, assetCount)));
  }

  const effectiveInput = Math.max(0, usage.inputTokens - usage.cachedInputTokens * 0.75);
  const inputCost = (effectiveInput / 1000) * (rule.manaPer1kInput ?? 0.5);
  const outputCost = (usage.outputTokens / 1000) * (rule.manaPer1kOutput ?? 2.0);
  return Math.max(1, Math.ceil(inputCost + outputCost));
}

function asNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function extractUsageFromResponseJson(
  provider: UpstreamProvider,
  payload: Record<string, unknown>,
): ExtractedTokenUsage {
  if (provider === 'anthropic') {
    const usage = (payload.usage ?? {}) as Record<string, unknown>;
    const cacheRead = asNumber(usage.cache_read_input_tokens);
    return {
      inputTokens: asNumber(usage.input_tokens) + cacheRead,
      outputTokens: asNumber(usage.output_tokens),
      cachedInputTokens: cacheRead,
    };
  }

  if (provider === 'gemini' && payload.usageMetadata) {
    const meta = payload.usageMetadata as Record<string, unknown>;
    return {
      inputTokens: asNumber(meta.promptTokenCount),
      outputTokens: asNumber(meta.candidatesTokenCount) + asNumber(meta.thoughtsTokenCount),
      cachedInputTokens: asNumber(meta.cachedContentTokenCount),
    };
  }

  const usage = (payload.usage ?? {}) as Record<string, unknown>;
  const details = (usage.prompt_tokens_details ?? {}) as Record<string, unknown>;
  return {
    inputTokens: asNumber(usage.prompt_tokens) || asNumber(usage.input_tokens),
    outputTokens: asNumber(usage.completion_tokens) || asNumber(usage.output_tokens),
    cachedInputTokens: asNumber(details.cached_tokens),
  };
}

export function createSseUsageTapStream(
  provider: UpstreamProvider,
  onComplete: (usage: ExtractedTokenUsage) => void,
): TransformStream<Uint8Array, Uint8Array> {
  const decoder = new TextDecoder();
  let remainder = '';
  const accumulated: ExtractedTokenUsage = {
    inputTokens: 0,
    outputTokens: 0,
    cachedInputTokens: 0,
  };

  function inspectLine(line: string): void {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) {
      return;
    }
    const rawJson = trimmed.slice(5).trim();
    if (!rawJson || rawJson === '[DONE]') {
      return;
    }
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      if (provider === 'anthropic') {
        if (parsed.type === 'message_start' && parsed.message) {
          const msgUsage = extractUsageFromResponseJson(
            'anthropic',
            parsed.message as Record<string, unknown>,
          );
          accumulated.inputTokens = msgUsage.inputTokens;
          accumulated.cachedInputTokens = msgUsage.cachedInputTokens;
        } else if (parsed.type === 'message_delta' && parsed.usage) {
          const deltaUsage = parsed.usage as Record<string, unknown>;
          accumulated.outputTokens = asNumber(deltaUsage.output_tokens);
        }
        return;
      }

      if (parsed.usage || parsed.usageMetadata) {
        const extracted = extractUsageFromResponseJson(provider, parsed);
        if (extracted.inputTokens > 0) accumulated.inputTokens = extracted.inputTokens;
        if (extracted.outputTokens > 0) accumulated.outputTokens = extracted.outputTokens;
        if (extracted.cachedInputTokens > 0) {
          accumulated.cachedInputTokens = extracted.cachedInputTokens;
        }
      }
    } catch {
      // Ignore partial or non-JSON comment frames
    }
  }

  return new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      remainder += decoder.decode(chunk, { stream: true });
      const lines = remainder.split('\n');
      remainder = lines.pop() ?? '';
      for (const line of lines) {
        inspectLine(line);
      }
    },
    flush() {
      if (remainder) {
        inspectLine(remainder);
      }
      onComplete(accumulated);
    },
  });
}
