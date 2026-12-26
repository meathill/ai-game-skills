import { ensureUserWallet } from '@aigameskills/db';
import { generateKeyPair, SignJWT } from 'jose';
import type Stripe from 'stripe';
import { describe, expect, it } from 'vitest';
import { createInMemoryD1 } from '../../../packages/db/tests/d1-mock.ts';
import {
  authenticateBearerApiKey,
  createUserApiKey,
  revokeUserApiKey,
} from '../src/server/auth/api-key-auth.ts';
import {
  type AccessAuthError,
  verifyCloudflareAccessRequest,
} from '../src/server/auth/cloudflare-access.ts';
import { processVerifiedStripeEvent } from '../src/server/billing/stripe-service.ts';
import type { WorkerRuntimeBindings } from '../src/server/env-config.ts';
import { handleChatCompletionsProxy } from '../src/server/proxy/ai-proxy-handlers.ts';

async function seedSingleUser(d1: D1Database, userId: string): Promise<void> {
  const now = 1_760_000_000_000;
  await d1
    .prepare(
      'INSERT INTO users (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)',
    )
    .bind(userId, 'Tester', `${userId}@aigameskills.com`, now, now)
    .run();
}

describe('apps/web Zero Trust Access, API Key Auth, Stripe Webhook & Proxy', () => {
  it('verifies valid Cloudflare Access RSA JWT and blocks missing or wrong-AUD tokens', async () => {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const teamDomain = 'https://meathill.cloudflareaccess.com';
    const policyAud = 'aud_admin_cms_12345';

    const validJwt = await new SignJWT({ email: 'meathill@aigameskills.com' })
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setSubject('admin_uuid_01')
      .setIssuer(teamDomain)
      .setAudience(policyAud)
      .setExpirationTime('10m')
      .sign(privateKey);

    const localResolver = async () => publicKey;

    const okReq = new Request('https://aigameskills.com/admin', {
      headers: { 'Cf-Access-Jwt-Assertion': validJwt },
    });
    const verified = await verifyCloudflareAccessRequest(
      okReq,
      { teamDomain, policyAud },
      localResolver,
    );
    expect(verified.email).toBe('meathill@aigameskills.com');
    expect(verified.isDevBypass).toBe(false);

    // Missing header -> 401
    const unauthReq = new Request('https://aigameskills.com/admin');
    await expect(
      verifyCloudflareAccessRequest(unauthReq, { teamDomain, policyAud }, localResolver),
    ).rejects.toMatchObject({
      name: 'AccessAuthError',
      status: 401,
    } satisfies Partial<AccessAuthError>);

    // Wrong audience -> 403
    await expect(
      verifyCloudflareAccessRequest(okReq, { teamDomain, policyAud: 'wrong_aud' }, localResolver),
    ).rejects.toMatchObject({
      name: 'AccessAuthError',
      status: 403,
    } satisfies Partial<AccessAuthError>);

    // Dev bypass works ONLY on localhost, never on production hostname
    await expect(
      verifyCloudflareAccessRequest(unauthReq, { allowDevAdmin: true }, localResolver),
    ).rejects.toMatchObject({ status: 500 });

    const localDevReq = new Request('http://localhost:3000/admin');
    const devAdmin = await verifyCloudflareAccessRequest(localDevReq, { allowDevAdmin: true });
    expect(devAdmin.isDevBypass).toBe(true);
  });

  it('creates SHA-256 hashed API keys, authenticates proxy calls, deducts Mana, and revokes cleanly', async () => {
    const d1 = createInMemoryD1();
    await seedSingleUser(d1, 'u_dev');
    await ensureUserWallet(d1, 'u_dev', 10);

    const createdKey = await createUserApiKey(d1, 'u_dev', 'Claude Code Mac');
    expect(createdKey.rawKey.startsWith('ags_live_')).toBe(true);

    const env: WorkerRuntimeBindings = {
      DB: d1,
      AGS_DEV_MOCK_AI: 'true',
    };
    const pendingTasks: Promise<unknown>[] = [];
    const ctx = {
      waitUntil(promise: Promise<unknown>) {
        pendingTasks.push(promise);
      },
    };

    const proxyReq = new Request('https://aigameskills.com/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${createdKey.rawKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gemini-2.5-flash',
        skillSlug: 'godot4-gdscript-idioms',
        messages: [{ role: 'user', content: 'Write CharacterBody2D dash' }],
      }),
    });

    const res = await handleChatCompletionsProxy(proxyReq, env, ctx);
    await Promise.all(pendingTasks);
    expect(res.status).toBe(200);

    const json = (await res.json()) as { ags_meta: { mana_charged: number } };
    expect(json.ags_meta.mana_charged).toBe(2);

    const walletAfter = await ensureUserWallet(d1, 'u_dev');
    expect(walletAfter.availableCredits).toBe(8);

    // Revoke key -> subsequent authentication returns null
    const revoked = await revokeUserApiKey(d1, 'u_dev', createdKey.id);
    expect(revoked).toBe(true);
    const afterRevoke = await authenticateBearerApiKey(d1, `Bearer ${createdKey.rawKey}`);
    expect(afterRevoke).toBeNull();
  });

  it('processes Stripe subscription and top-up webhook events idempotently', async () => {
    const d1 = createInMemoryD1();
    await seedSingleUser(d1, 'u_sub');
    const now = 1_760_000_000_000;

    const checkoutEvent = {
      id: 'evt_stripe_sub_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_1',
          customer: 'cus_abc',
          subscription: 'sub_xyz',
          client_reference_id: 'u_sub',
          metadata: { userId: 'u_sub', sku: 'pro_monthly' },
        },
      },
    } as unknown as Stripe.Event;

    const first = await processVerifiedStripeEvent(d1, checkoutEvent, now);
    expect(first.duplicate).toBe(false);

    const second = await processVerifiedStripeEvent(d1, checkoutEvent, now);
    expect(second.duplicate).toBe(true);

    const topupEvent = {
      id: 'evt_stripe_topup_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_2',
          payment_status: 'paid',
          client_reference_id: 'u_sub',
          metadata: { userId: 'u_sub', sku: 'topup_1000' },
        },
      },
    } as unknown as Stripe.Event;

    const deferred = {
      ...topupEvent,
      id: 'evt_pending',
      data: { object: { ...topupEvent.data.object, payment_status: 'unpaid' } },
    } as Stripe.Event;
    await processVerifiedStripeEvent(d1, deferred, now);
    expect((await ensureUserWallet(d1, 'u_sub', 50, now)).topupCredits).toBe(0);
    await processVerifiedStripeEvent(
      d1,
      {
        ...topupEvent,
        id: 'evt_delayed',
        type: 'checkout.session.async_payment_succeeded',
      } as Stripe.Event,
      now,
    );
    expect((await ensureUserWallet(d1, 'u_sub', 50, now)).topupCredits).toBe(1000);
    await processVerifiedStripeEvent(d1, topupEvent, now);
    const wallet = await ensureUserWallet(d1, 'u_sub', 50, now);
    expect(wallet.planTier).toBe('pro_monthly');
    expect(wallet.subCredits).toBe(2000);
    expect(wallet.topupCredits).toBe(1000);
    expect(wallet.availableCredits).toBe(3000);
  });
});
