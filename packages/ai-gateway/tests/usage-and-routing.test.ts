import { describe, expect, it } from 'vitest';
import {
  calculateManaCharge,
  createSseUsageTapStream,
  dispatchImageGeneration,
  type ExtractedTokenUsage,
  resolveChatCompletionsTarget,
  type UpstreamGatewayError,
} from '../src/index.ts';

describe('@aigameskills/ai-gateway usage & routing', () => {
  it('separates cf-aig-authorization from upstream Authorization on Cloudflare AI Gateway', () => {
    const target = resolveChatCompletionsTarget('claude-sonnet-4-5', {
      cfAccountId: 'acc_123',
      cfGatewayId: 'api-router',
      cfAigToken: 'cf_gateway_secret',
      anthropicApiKey: 'sk-ant-real',
    });

    expect(target.url).toBe(
      'https://gateway.ai.cloudflare.com/v1/acc_123/api-router/compat/chat/completions',
    );
    expect(target.headers['cf-aig-authorization']).toBe('Bearer cf_gateway_secret');
    expect(target.headers.Authorization).toBe('Bearer sk-ant-real');
  });

  it('prioritizes mui-api unified router when configured', () => {
    const target = resolveChatCompletionsTarget('gemini-2.5-flash', {
      muiApiBaseUrl: 'https://router.example.com/',
      muiApiKey: 'mui_secret',
      cfAccountId: 'acc_123',
      cfGatewayId: 'api-router',
    });

    expect(target.url).toBe('https://router.example.com/v1/chat/completions');
    expect(target.headers.Authorization).toBe('Bearer mui_secret');
  });

  it('extracts streaming SSE token usage across Anthropic split events and computes Mana', async () => {
    let captured: ExtractedTokenUsage | null = null;
    const tap = createSseUsageTapStream('anthropic', (u) => {
      captured = u;
    });

    const encoder = new TextEncoder();
    const chunks = [
      'event: message_start\ndata: {"type":"message_start","message":{"usage":{"input_tokens":1500,"cache_read_input_tokens":400}}}\n\n',
      'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"text":"extends CharacterBody2D"}}\n\n',
      'event: message_delta\ndata: {"type":"message_delta","usage":{"output_tokens":600}}\n\n',
      'data: [DONE]\n\n',
    ];

    const readable = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const c of chunks) {
          controller.enqueue(encoder.encode(c));
        }
        controller.close();
      },
    });

    const reader = readable.pipeThrough(tap).getReader();
    while (!(await reader.read()).done) {
      // drain stream
    }

    expect(captured).toEqual({
      inputTokens: 1900,
      outputTokens: 600,
      cachedInputTokens: 400,
    });

    if (!captured) {
      throw new Error('Expected SSE stream to capture usage');
    }
    const mana = calculateManaCharge('claude-sonnet-4-5', captured);
    expect(mana).toBeGreaterThanOrEqual(8);
  });

  it('surfaces upstream 429 quota exhaustion explicitly without silent degradation', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ detail: 'Rate limit exceeded' }), {
        status: 429,
        headers: { 'retry-after': '45' },
      });

    await expect(
      dispatchImageGeneration(
        { prompt: 'pixel sword' },
        { falApiKey: 'fal_test_key' },
        undefined,
        '/api/v1/assets',
        mockFetch,
      ),
    ).rejects.toMatchObject({
      name: 'UpstreamGatewayError',
      status: 429,
      retryAfterSeconds: 45,
    } satisfies Partial<UpstreamGatewayError>);
  });
});

it('角色图请求明确使用 PNG，下载后能直接交给切帧脚本', async () => {
  const mockFetch: typeof fetch = async (_, init) => {
    expect(JSON.parse(String(init?.body))).toMatchObject({ output_format: 'png', num_images: 1 });
    return Response.json({
      images: [{ url: 'https://assets.example.invalid/orc.png', content_type: 'image/png' }],
    });
  };
  const image = await dispatchImageGeneration(
    { prompt: 'orc sentry' },
    { falApiKey: 'test' },
    undefined,
    '/api/v1/assets',
    mockFetch,
  );
  expect(image.url).toMatch(/orc\.png$/);
});
