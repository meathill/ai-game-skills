import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { users } from './auth.ts';

export const creditWallets = sqliteTable('credit_wallets', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  subCredits: integer('sub_credits').notNull().default(0),
  subExpiresAt: integer('sub_expires_at'),
  topupCredits: integer('topup_credits').notNull().default(0),
  reservedCredits: integer('reserved_credits').notNull().default(0),
  planTier: text('plan_tier').notNull().default('free'),
  updatedAt: integer('updated_at').notNull(),
});

export const creditLedger = sqliteTable(
  'credit_ledger',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    deltaSub: integer('delta_sub').notNull().default(0),
    deltaTopup: integer('delta_topup').notNull().default(0),
    reason: text('reason').notNull(),
    referenceId: text('reference_id').notNull(),
    metadataJson: text('metadata_json'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_credit_ledger_ref').on(table.referenceId),
    index('idx_credit_ledger_user_time').on(table.userId, table.createdAt),
  ],
);

export const subscriptions = sqliteTable(
  'subscriptions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    stripeCustomerId: text('stripe_customer_id').notNull(),
    stripeSubscriptionId: text('stripe_subscription_id').notNull(),
    stripePriceId: text('stripe_price_id').notNull(),
    status: text('status').notNull(),
    currentPeriodEnd: integer('current_period_end').notNull(),
    cancelAtPeriodEnd: integer('cancel_at_period_end', { mode: 'boolean' })
      .notNull()
      .default(false),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [uniqueIndex('idx_subscriptions_stripe_sub').on(table.stripeSubscriptionId)],
);

export const stripeWebhookEvents = sqliteTable('stripe_webhook_events', {
  eventId: text('event_id').primaryKey(),
  eventType: text('event_type').notNull(),
  processedAt: integer('processed_at').notNull(),
});

export const aiJobs = sqliteTable(
  'ai_jobs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    skillSlug: text('skill_slug'),
    modality: text('modality').notNull(),
    provider: text('provider').notNull(),
    upstreamJobId: text('upstream_job_id'),
    status: text('status').notNull().default('queued'),
    reservedMana: integer('reserved_mana').notNull().default(0),
    actualMana: integer('actual_mana'),
    inputJson: text('input_json').notNull(),
    outputUrl: text('output_url'),
    r2Key: text('r2_key'),
    errorMessage: text('error_message'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [index('idx_ai_jobs_user').on(table.userId, table.createdAt)],
);

export const aiUsageLogs = sqliteTable(
  'ai_usage_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    apiKeyId: text('api_key_id'),
    skillSlug: text('skill_slug'),
    model: text('model').notNull(),
    modality: text('modality').notNull(),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    manaCharged: integer('mana_charged').notNull().default(0),
    latencyMs: integer('latency_ms').notNull().default(0),
    status: text('status').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('idx_ai_usage_logs_created').on(table.createdAt)],
);
