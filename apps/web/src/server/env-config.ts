import type { AiGatewayEnvConfig } from '@aigameskills/ai-gateway';
import type { CloudflareAccessConfig } from './auth/cloudflare-access.ts';

export interface WorkerRuntimeBindings {
  DB: D1Database;
  OAUTH_KV?: KVNamespace;
  COMMUNITY_BOUNTIES_PAUSED?: string;
  MAIL_FROM?: string;
  RESEND_API_KEY?: string;
  BUCKET?: R2Bucket;
  SITE_URL?: string;
  DEFAULT_LOCALE?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_POLICY_AUD?: string;
  AGS_ALLOW_DEV_ADMIN?: string;
  AGS_DEV_MOCK_AI?: string;
  CF_ACCOUNT_ID?: string;
  CF_GATEWAY_ID?: string;
  CF_AIG_TOKEN?: string;
  MUI_API_BASE_URL?: string;
  MUI_API_KEY?: string;
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  GEMINI_API_KEY?: string;
  FAL_KEY?: string;
  BETTER_AUTH_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  STRIPE_RESTRICTED_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PRICE_PRO_MONTHLY?: string;
  STRIPE_PRICE_PRO_YEARLY?: string;
  STRIPE_PRICE_TOPUP_1000?: string;
  STRIPE_PRICE_TOPUP_4000?: string;
}

export function extractAccessConfig(env: WorkerRuntimeBindings): CloudflareAccessConfig {
  return {
    teamDomain: env.CF_ACCESS_TEAM_DOMAIN,
    policyAud: env.CF_ACCESS_POLICY_AUD,
    allowDevAdmin: env.AGS_ALLOW_DEV_ADMIN === 'true',
  };
}

export function extractAiGatewayConfig(env: WorkerRuntimeBindings): AiGatewayEnvConfig {
  return {
    cfAccountId: env.CF_ACCOUNT_ID,
    cfGatewayId: env.CF_GATEWAY_ID,
    cfAigToken: env.CF_AIG_TOKEN,
    muiApiBaseUrl: env.MUI_API_BASE_URL,
    muiApiKey: env.MUI_API_KEY,
    openaiApiKey: env.OPENAI_API_KEY,
    anthropicApiKey: env.ANTHROPIC_API_KEY,
    geminiApiKey: env.GEMINI_API_KEY,
    falApiKey: env.FAL_KEY,
    devMockAi: env.AGS_DEV_MOCK_AI === 'true',
  };
}
