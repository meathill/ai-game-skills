import { seedDatabase } from '@aigameskills/db';

let initializedPromise: Promise<void> | null = null;

const BOOTSTRAP_TABLES_DDL = [
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, email_verified INTEGER NOT NULL DEFAULT 0, image TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY NOT NULL, expires_at INTEGER NOT NULL, token TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, ip_address TEXT, user_agent TEXT, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE)`,
  `CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL, provider_id TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, access_token TEXT, refresh_token TEXT, id_token TEXT, access_token_expires_at INTEGER, refresh_token_expires_at INTEGER, scope TEXT, password TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS verifications (id TEXT PRIMARY KEY NOT NULL, identifier TEXT NOT NULL, value TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER, updated_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS api_keys (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, key_prefix TEXT NOT NULL, key_hash TEXT NOT NULL, last_used_at INTEGER, revoked_at INTEGER, created_at INTEGER NOT NULL)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash)`,
  `CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY NOT NULL, slug TEXT NOT NULL UNIQUE, slot_code TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0, label_en TEXT NOT NULL, label_zh TEXT NOT NULL, tagline_en TEXT NOT NULL, tagline_zh TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS skills (id TEXT PRIMARY KEY NOT NULL, slug TEXT NOT NULL UNIQUE, category_id TEXT NOT NULL REFERENCES categories(id), status TEXT NOT NULL DEFAULT 'published', version TEXT NOT NULL DEFAULT '1.0.0', engines_json TEXT NOT NULL, modalities_json TEXT NOT NULL, stat_token_efficiency INTEGER NOT NULL DEFAULT 8, stat_autonomy INTEGER NOT NULL DEFAULT 8, stat_complexity INTEGER NOT NULL DEFAULT 6, playground_cost_mana INTEGER NOT NULL DEFAULT 5, playground_model_class TEXT NOT NULL DEFAULT 'llm', featured_rank INTEGER, install_count INTEGER NOT NULL DEFAULT 0, author_name TEXT, source_url TEXT, license TEXT, upstream_commit TEXT, upstream_branch TEXT, upstream_pr_url TEXT, upstream_synced_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS skill_translations (id TEXT PRIMARY KEY NOT NULL, skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE, locale TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL, skill_markdown TEXT NOT NULL, playground_prompt_template TEXT NOT NULL, playground_input_label TEXT NOT NULL, playground_default_input TEXT NOT NULL, seo_title TEXT NOT NULL, seo_description TEXT NOT NULL)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_skill_translations_locale ON skill_translations(skill_id, locale)`,
  `CREATE TABLE IF NOT EXISTS skill_files (id TEXT PRIMARY KEY NOT NULL, skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE, path TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'script', content TEXT NOT NULL)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_skill_files_path ON skill_files(skill_id, path)`,
  `CREATE TABLE IF NOT EXISTS credit_wallets (user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE, sub_credits INTEGER NOT NULL DEFAULT 0, sub_expires_at INTEGER, topup_credits INTEGER NOT NULL DEFAULT 0, reserved_credits INTEGER NOT NULL DEFAULT 0, plan_tier TEXT NOT NULL DEFAULT 'free', updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS credit_ledger (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, delta_sub INTEGER NOT NULL DEFAULT 0, delta_topup INTEGER NOT NULL DEFAULT 0, reason TEXT NOT NULL, reference_id TEXT NOT NULL, metadata_json TEXT, created_at INTEGER NOT NULL)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_ledger_ref ON credit_ledger(reference_id)`,
  `CREATE TABLE IF NOT EXISTS subscriptions (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, stripe_customer_id TEXT NOT NULL, stripe_subscription_id TEXT NOT NULL, stripe_price_id TEXT NOT NULL, status TEXT NOT NULL, current_period_end INTEGER NOT NULL, cancel_at_period_end INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_stripe_sub ON subscriptions(stripe_subscription_id)`,
  `CREATE TABLE IF NOT EXISTS stripe_webhook_events (event_id TEXT PRIMARY KEY NOT NULL, event_type TEXT NOT NULL, processed_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ai_jobs (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, skill_slug TEXT, modality TEXT NOT NULL, provider TEXT NOT NULL, upstream_job_id TEXT, status TEXT NOT NULL DEFAULT 'queued', reserved_mana INTEGER NOT NULL DEFAULT 0, actual_mana INTEGER, input_json TEXT NOT NULL, output_url TEXT, r2_key TEXT, error_message TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ai_usage_logs (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, api_key_id TEXT, skill_slug TEXT, model TEXT NOT NULL, modality TEXT NOT NULL, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0, mana_charged INTEGER NOT NULL DEFAULT 0, latency_ms INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL, created_at INTEGER NOT NULL)`,
];

export async function ensureDatabaseBootstrapped(d1: D1Database): Promise<void> {
  if (!initializedPromise) {
    initializedPromise = (async () => {
      try {
        const check = await d1
          .prepare('SELECT COUNT(*) AS cnt FROM skills')
          .first<{ cnt: number }>();
        if (check && check.cnt > 0) {
          return;
        }
      } catch {
        await d1.batch(BOOTSTRAP_TABLES_DDL.map((sql) => d1.prepare(sql)));
      }
      await seedDatabase(d1);
    })().catch((err) => {
      initializedPromise = null;
      throw err;
    });
  }
  await initializedPromise;
}
