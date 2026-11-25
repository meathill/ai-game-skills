export const STARTER_SIGNUP_MANA = 50;
export const PRO_MONTHLY_MANA = 2000;
export const PRO_YEARLY_MONTHLY_MANA = 2500;

export type PlanTier = 'free' | 'pro_monthly' | 'pro_yearly';

export type LedgerReason =
  | 'signup_bonus'
  | 'sub_grant'
  | 'topup_grant'
  | 'ai_usage'
  | 'admin_adjust';

export interface WalletSnapshot {
  userId: string;
  subCredits: number;
  subExpiresAt: number | null;
  topupCredits: number;
  reservedCredits: number;
  planTier: PlanTier;
  activeSubCredits: number;
  availableCredits: number;
}

interface RawWalletRow {
  user_id: string;
  sub_credits: number;
  sub_expires_at: number | null;
  topup_credits: number;
  reserved_credits: number;
  plan_tier: string;
}

export function computeWalletSnapshot(row: RawWalletRow, nowMs = Date.now()): WalletSnapshot {
  const isSubActive = row.sub_expires_at === null || row.sub_expires_at > nowMs;
  const activeSubCredits = isSubActive ? row.sub_credits : 0;
  const availableCredits = Math.max(0, activeSubCredits + row.topup_credits - row.reserved_credits);

  return {
    userId: row.user_id,
    subCredits: row.sub_credits,
    subExpiresAt: row.sub_expires_at,
    topupCredits: row.topup_credits,
    reservedCredits: row.reserved_credits,
    planTier: (row.plan_tier as PlanTier) ?? 'free',
    activeSubCredits,
    availableCredits,
  };
}

export async function ensureUserWallet(
  d1: D1Database,
  userId: string,
  signupBonusMana = STARTER_SIGNUP_MANA,
  nowMs = Date.now(),
): Promise<WalletSnapshot> {
  const existing = await d1
    .prepare('SELECT * FROM credit_wallets WHERE user_id = ?')
    .bind(userId)
    .first<RawWalletRow>();

  if (existing) {
    return computeWalletSnapshot(existing, nowMs);
  }

  await d1.batch([
    d1
      .prepare(
        `INSERT OR IGNORE INTO credit_wallets
          (user_id, sub_credits, sub_expires_at, topup_credits, reserved_credits, plan_tier, updated_at)
         VALUES (?, ?, NULL, 0, 0, 'free', ?)`,
      )
      .bind(userId, signupBonusMana, nowMs),
    d1
      .prepare(
        `INSERT OR IGNORE INTO credit_ledger
          (id, user_id, delta_sub, delta_topup, reason, reference_id, metadata_json, created_at)
         VALUES (?, ?, ?, 0, 'signup_bonus', ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        userId,
        signupBonusMana,
        `signup:${userId}`,
        JSON.stringify({ bonus: signupBonusMana }),
        nowMs,
      ),
  ]);

  const created = await d1
    .prepare('SELECT * FROM credit_wallets WHERE user_id = ?')
    .bind(userId)
    .first<RawWalletRow>();

  if (!created) {
    throw new Error(`Failed to initialize credit wallet for user ${userId}`);
  }
  return computeWalletSnapshot(created, nowMs);
}

export interface ReserveManaParams {
  userId: string;
  amount: number;
  nowMs?: number;
}

export async function reserveMana(
  d1: D1Database,
  params: ReserveManaParams,
): Promise<{ ok: boolean; snapshot: WalletSnapshot }> {
  const nowMs = params.nowMs ?? Date.now();
  if (params.amount <= 0 || !Number.isInteger(params.amount)) {
    throw new Error('Reserved Mana amount must be a positive integer');
  }

  await ensureUserWallet(d1, params.userId, STARTER_SIGNUP_MANA, nowMs);

  const updateRes = await d1
    .prepare(
      `UPDATE credit_wallets
       SET reserved_credits = reserved_credits + ?,
           updated_at = ?
       WHERE user_id = ?
         AND ((CASE WHEN sub_expires_at IS NULL OR sub_expires_at > ? THEN sub_credits ELSE 0 END)
              + topup_credits - reserved_credits) >= ?`,
    )
    .bind(params.amount, nowMs, params.userId, nowMs, params.amount)
    .run();

  const updatedRow = await d1
    .prepare('SELECT * FROM credit_wallets WHERE user_id = ?')
    .bind(params.userId)
    .first<RawWalletRow>();

  if (!updatedRow) {
    throw new Error(`Wallet missing for user ${params.userId}`);
  }

  return {
    ok: (updateRes.meta.changes ?? 0) > 0,
    snapshot: computeWalletSnapshot(updatedRow, nowMs),
  };
}

export async function releaseReservedMana(
  d1: D1Database,
  userId: string,
  reservedAmount: number,
  nowMs = Date.now(),
): Promise<void> {
  if (reservedAmount <= 0) {
    return;
  }
  await d1
    .prepare(
      `UPDATE credit_wallets
       SET reserved_credits = MAX(0, reserved_credits - ?),
           updated_at = ?
       WHERE user_id = ?`,
    )
    .bind(reservedAmount, nowMs, userId)
    .run();
}

export interface SettleManaParams {
  userId: string;
  reservedAmount: number;
  actualAmount: number;
  requestId: string;
  metadata?: Record<string, unknown>;
  nowMs?: number;
}

export async function settleMana(
  d1: D1Database,
  params: SettleManaParams,
): Promise<WalletSnapshot> {
  const nowMs = params.nowMs ?? Date.now();
  const actual = Math.max(0, Math.ceil(params.actualAmount));
  const referenceId = `usage:${params.requestId}`;

  const existingLedger = await d1
    .prepare('SELECT id FROM credit_ledger WHERE reference_id = ?')
    .bind(referenceId)
    .first<{ id: string }>();

  const currentRow = await d1
    .prepare('SELECT * FROM credit_wallets WHERE user_id = ?')
    .bind(params.userId)
    .first<RawWalletRow>();

  if (!currentRow) {
    throw new Error(`Wallet not found for user ${params.userId}`);
  }

  if (existingLedger) {
    return computeWalletSnapshot(currentRow, nowMs);
  }

  const isSubActive = currentRow.sub_expires_at === null || currentRow.sub_expires_at > nowMs;
  const usableSub = isSubActive ? currentRow.sub_credits : 0;
  const deductSub = Math.min(usableSub, actual);
  const deductTopup = Math.min(currentRow.topup_credits, actual - deductSub);

  const nextSub = isSubActive ? currentRow.sub_credits - deductSub : 0;
  const nextTopup = currentRow.topup_credits - deductTopup;
  const nextReserved = Math.max(0, currentRow.reserved_credits - params.reservedAmount);

  await d1.batch([
    d1
      .prepare(
        `UPDATE credit_wallets
         SET sub_credits = ?,
             topup_credits = ?,
             reserved_credits = ?,
             updated_at = ?
         WHERE user_id = ?`,
      )
      .bind(nextSub, nextTopup, nextReserved, nowMs, params.userId),
    d1
      .prepare(
        `INSERT INTO credit_ledger
          (id, user_id, delta_sub, delta_topup, reason, reference_id, metadata_json, created_at)
         VALUES (?, ?, ?, ?, 'ai_usage', ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        params.userId,
        -deductSub,
        -deductTopup,
        referenceId,
        params.metadata ? JSON.stringify(params.metadata) : null,
        nowMs,
      ),
  ]);

  const finalRow = await d1
    .prepare('SELECT * FROM credit_wallets WHERE user_id = ?')
    .bind(params.userId)
    .first<RawWalletRow>();

  if (!finalRow) {
    throw new Error(`Wallet disappeared for user ${params.userId}`);
  }
  return computeWalletSnapshot(finalRow, nowMs);
}

export interface GrantCreditsParams {
  userId: string;
  referenceId: string;
  reason: Exclude<LedgerReason, 'ai_usage' | 'signup_bonus'>;
  subCreditsReset?: number;
  subExpiresAt?: number | null;
  topupCreditsDelta?: number;
  planTier?: PlanTier;
  metadata?: Record<string, unknown>;
  nowMs?: number;
}

export async function grantCreditsIdempotent(
  d1: D1Database,
  params: GrantCreditsParams,
): Promise<{ applied: boolean; snapshot: WalletSnapshot }> {
  const nowMs = params.nowMs ?? Date.now();
  await ensureUserWallet(d1, params.userId, STARTER_SIGNUP_MANA, nowMs);

  const duplicate = await d1
    .prepare('SELECT id FROM credit_ledger WHERE reference_id = ?')
    .bind(params.referenceId)
    .first<{ id: string }>();

  const beforeRow = await d1
    .prepare('SELECT * FROM credit_wallets WHERE user_id = ?')
    .bind(params.userId)
    .first<RawWalletRow>();

  if (!beforeRow) {
    throw new Error(`Wallet missing for user ${params.userId}`);
  }

  if (duplicate) {
    return { applied: false, snapshot: computeWalletSnapshot(beforeRow, nowMs) };
  }

  const nextSub =
    params.subCreditsReset !== undefined ? params.subCreditsReset : beforeRow.sub_credits;
  const nextSubExpires =
    params.subExpiresAt !== undefined ? params.subExpiresAt : beforeRow.sub_expires_at;
  const topupDelta = params.topupCreditsDelta ?? 0;
  const nextTopup = Math.max(0, beforeRow.topup_credits + topupDelta);
  const nextTier = params.planTier ?? (beforeRow.plan_tier as PlanTier);
  const deltaSub = nextSub - beforeRow.sub_credits;

  await d1.batch([
    d1
      .prepare(
        `UPDATE credit_wallets
         SET sub_credits = ?,
             sub_expires_at = ?,
             topup_credits = ?,
             plan_tier = ?,
             updated_at = ?
         WHERE user_id = ?`,
      )
      .bind(nextSub, nextSubExpires, nextTopup, nextTier, nowMs, params.userId),
    d1
      .prepare(
        `INSERT INTO credit_ledger
          (id, user_id, delta_sub, delta_topup, reason, reference_id, metadata_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        params.userId,
        deltaSub,
        topupDelta,
        params.reason,
        params.referenceId,
        params.metadata ? JSON.stringify(params.metadata) : null,
        nowMs,
      ),
  ]);

  const afterRow = await d1
    .prepare('SELECT * FROM credit_wallets WHERE user_id = ?')
    .bind(params.userId)
    .first<RawWalletRow>();

  if (!afterRow) {
    throw new Error(`Wallet missing after grant for user ${params.userId}`);
  }

  return { applied: true, snapshot: computeWalletSnapshot(afterRow, nowMs) };
}
