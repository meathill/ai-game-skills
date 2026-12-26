import {
  grantCreditsIdempotent,
  PRO_MONTHLY_MANA,
  PRO_YEARLY_MONTHLY_MANA,
} from '@aigameskills/db';
import Stripe from 'stripe';
import type { WorkerRuntimeBindings } from '../env-config.ts';

export type BillingSku = 'pro_monthly' | 'pro_yearly' | 'topup_1000' | 'topup_4000';

export const BILLING_SKU_META: Record<
  BillingSku,
  {
    mode: 'subscription' | 'payment';
    manaAmount: number;
    planTier?: 'pro_monthly' | 'pro_yearly';
    displayPriceUsd: number;
  }
> = {
  pro_monthly: {
    mode: 'subscription',
    manaAmount: PRO_MONTHLY_MANA,
    planTier: 'pro_monthly',
    displayPriceUsd: 19,
  },
  pro_yearly: {
    mode: 'subscription',
    manaAmount: PRO_YEARLY_MONTHLY_MANA,
    planTier: 'pro_yearly',
    displayPriceUsd: 180,
  },
  topup_1000: {
    mode: 'payment',
    manaAmount: 1000,
    displayPriceUsd: 10,
  },
  topup_4000: {
    mode: 'payment',
    manaAmount: 4000,
    displayPriceUsd: 35,
  },
};

export function createStripeClient(env: WorkerRuntimeBindings): Stripe {
  if (!env.STRIPE_RESTRICTED_KEY) {
    throw new Error('STRIPE_RESTRICTED_KEY is not configured');
  }
  return new Stripe(env.STRIPE_RESTRICTED_KEY, {
    httpClient: Stripe.createFetchHttpClient(),
  });
}

function resolveStripePriceId(sku: BillingSku, env: WorkerRuntimeBindings): string {
  const map: Record<BillingSku, string | undefined> = {
    pro_monthly: env.STRIPE_PRICE_PRO_MONTHLY,
    pro_yearly: env.STRIPE_PRICE_PRO_YEARLY,
    topup_1000: env.STRIPE_PRICE_TOPUP_1000,
    topup_4000: env.STRIPE_PRICE_TOPUP_4000,
  };
  const priceId = map[sku];
  if (!priceId) {
    throw new Error(`Stripe Price ID is not configured for SKU "${sku}"`);
  }
  return priceId;
}

export async function createStripeCheckoutUrl(params: {
  env: WorkerRuntimeBindings;
  userId: string;
  userEmail: string;
  sku: BillingSku;
  originUrl: string;
  stripeClient?: Stripe;
}): Promise<string> {
  const stripe = params.stripeClient ?? createStripeClient(params.env);
  const priceId = resolveStripePriceId(params.sku, params.env);
  const meta = BILLING_SKU_META[params.sku];

  // Dynamic payment methods enabled automatically by omitting payment_method_types
  const session = await stripe.checkout.sessions.create({
    mode: meta.mode,
    customer_email: params.userEmail,
    client_reference_id: params.userId,
    line_items: [{ price: priceId, quantity: 1 }],
    metadata: {
      userId: params.userId,
      sku: params.sku,
    },
    success_url: `${params.originUrl}/dashboard?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${params.originUrl}/pricing?checkout=cancelled`,
  });

  if (!session.url) {
    throw new Error('Stripe Checkout session did not return a redirect URL');
  }
  return session.url;
}

export async function createCustomerPortalUrl(params: {
  env: WorkerRuntimeBindings;
  d1: D1Database;
  userId: string;
  originUrl: string;
  stripeClient?: Stripe;
}): Promise<string> {
  const subRow = await params.d1
    .prepare(
      'SELECT stripe_customer_id FROM subscriptions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1',
    )
    .bind(params.userId)
    .first<{ stripe_customer_id: string }>();

  if (!subRow?.stripe_customer_id) {
    throw new Error('No active Stripe customer record found for this account');
  }

  const stripe = params.stripeClient ?? createStripeClient(params.env);
  const portal = await stripe.billingPortal.sessions.create({
    customer: subRow.stripe_customer_id,
    return_url: `${params.originUrl}/dashboard`,
  });

  return portal.url;
}

export async function processVerifiedStripeEvent(
  d1: D1Database,
  event: Stripe.Event,
  nowMs = Date.now(),
): Promise<{ duplicate: boolean; handled: boolean }> {
  const seen = await d1
    .prepare('SELECT event_id FROM stripe_webhook_events WHERE event_id = ?')
    .bind(event.id)
    .first<{ event_id: string }>();

  if (seen) {
    return { duplicate: true, handled: false };
  }

  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'checkout.session.async_payment_succeeded'
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.metadata?.userId ?? session.client_reference_id;
    const sku = session.metadata?.sku as BillingSku | undefined;

    if (userId && sku && sku in BILLING_SKU_META) {
      const skuInfo = BILLING_SKU_META[sku];
      if (skuInfo.mode === 'payment' && session.payment_status === 'paid') {
        // 延迟支付成功和结账完成可能对应同一笔充值，只允许同一个会话入账一次。
        await grantCreditsIdempotent(d1, {
          userId,
          referenceId: `stripe:checkout:${session.id}`,
          reason: 'topup_grant',
          topupCreditsDelta: skuInfo.manaAmount,
          metadata: { sku, sessionId: session.id },
          nowMs,
        });
      } else if (
        event.type === 'checkout.session.completed' &&
        skuInfo.mode === 'subscription' &&
        typeof session.subscription === 'string'
      ) {
        const periodEndMs = nowMs + 31 * 86_400_000;
        await d1
          .prepare(
            `INSERT INTO subscriptions
              (id, user_id, stripe_customer_id, stripe_subscription_id, stripe_price_id, status, current_period_end, cancel_at_period_end, updated_at)
             VALUES (?, ?, ?, ?, ?, 'active', ?, 0, ?)
             ON CONFLICT(stripe_subscription_id) DO UPDATE SET
               status = 'active',
               updated_at = excluded.updated_at`,
          )
          .bind(
            `sub_${crypto.randomUUID()}`,
            userId,
            typeof session.customer === 'string' ? session.customer : 'cus_unknown',
            session.subscription,
            sku,
            periodEndMs,
            nowMs,
          )
          .run();

        await grantCreditsIdempotent(d1, {
          userId,
          referenceId: `stripe:${event.id}`,
          reason: 'sub_grant',
          subCreditsReset: skuInfo.manaAmount,
          subExpiresAt: periodEndMs,
          planTier: skuInfo.planTier,
          metadata: { sku, subscriptionId: session.subscription },
          nowMs,
        });
      }
    }
  } else if (event.type === 'invoice.paid') {
    const invoice = event.data.object as Stripe.Invoice & { subscription?: string };
    const subId =
      typeof invoice.subscription === 'string'
        ? invoice.subscription
        : (invoice.parent?.subscription_details?.subscription as string | undefined);

    if (subId && invoice.billing_reason === 'subscription_cycle') {
      const subRecord = await d1
        .prepare(
          'SELECT user_id, stripe_price_id FROM subscriptions WHERE stripe_subscription_id = ?',
        )
        .bind(subId)
        .first<{ user_id: string; stripe_price_id: string }>();

      if (subRecord) {
        const isYearly = subRecord.stripe_price_id.includes('yearly');
        const nextExpiry = nowMs + 31 * 86_400_000;
        await grantCreditsIdempotent(d1, {
          userId: subRecord.user_id,
          referenceId: `stripe:${event.id}`,
          reason: 'sub_grant',
          subCreditsReset: isYearly ? PRO_YEARLY_MONTHLY_MANA : PRO_MONTHLY_MANA,
          subExpiresAt: nextExpiry,
          planTier: isYearly ? 'pro_yearly' : 'pro_monthly',
          metadata: { invoiceId: invoice.id },
          nowMs,
        });
      }
    }
  } else if (event.type === 'customer.subscription.deleted') {
    const subscription = event.data.object as Stripe.Subscription;
    const subRecord = await d1
      .prepare('SELECT user_id FROM subscriptions WHERE stripe_subscription_id = ?')
      .bind(subscription.id)
      .first<{ user_id: string }>();

    if (subRecord) {
      await d1.batch([
        d1
          .prepare(
            "UPDATE subscriptions SET status = 'canceled', updated_at = ? WHERE stripe_subscription_id = ?",
          )
          .bind(nowMs, subscription.id),
        d1
          .prepare("UPDATE credit_wallets SET plan_tier = 'free', updated_at = ? WHERE user_id = ?")
          .bind(nowMs, subRecord.user_id),
      ]);
    }
  }

  await d1
    .prepare(
      'INSERT OR IGNORE INTO stripe_webhook_events (event_id, event_type, processed_at) VALUES (?, ?, ?)',
    )
    .bind(event.id, event.type, nowMs)
    .run();

  return { duplicate: false, handled: true };
}
