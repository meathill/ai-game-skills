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

  // 在同一批次内按实际余额生成流水，只有本次新写入的流水才能更新钱包。
  const id = crypto.randomUUID();
  const reserved = Math.max(0, params.reservedAmount);
  await d1.batch([
    d1
      .prepare(`INSERT INTO credit_ledger (id,user_id,delta_sub,delta_topup,reason,reference_id,metadata_json,created_at)
 SELECT ?,user_id,-min(active,?),-min(topup_credits,max(0,?-active)),'ai_usage',?,?,?
 FROM (SELECT *,CASE WHEN sub_expires_at IS NULL OR sub_expires_at>? THEN sub_credits ELSE 0 END active FROM credit_wallets WHERE user_id=?) WHERE true
 ON CONFLICT(reference_id) DO NOTHING`)
      .bind(
        id,
        actual,
        actual,
        referenceId,
        JSON.stringify(params.metadata ?? null),
        nowMs,
        nowMs,
        params.userId,
      ),
    d1
      .prepare(`UPDATE credit_wallets SET sub_credits=(CASE WHEN sub_expires_at IS NULL OR sub_expires_at>? THEN sub_credits ELSE 0 END)+l.delta_sub,
 topup_credits=topup_credits+l.delta_topup,reserved_credits=max(0,reserved_credits-?),updated_at=?
 FROM credit_ledger AS l WHERE l.id=? AND l.user_id=credit_wallets.user_id`)
      .bind(nowMs, reserved, nowMs, id),
  ]);
  return readWallet(d1, params.userId, nowMs);
}
async function readWallet(db: D1Database, id: string, now: number) {
  const row = await db
    .prepare('SELECT * FROM credit_wallets WHERE user_id=?')
    .bind(id)
    .first<RawWalletRow>();
  if (!row) throw new Error('Wallet missing');
  return computeWalletSnapshot(row, now);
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

  const id = crypto.randomUUID();
  const result = await d1.batch([
    d1
      .prepare(`INSERT INTO credit_ledger(id,user_id,delta_sub,delta_topup,reason,reference_id,metadata_json,created_at)
 SELECT ?,user_id,coalesce(?,sub_credits)-sub_credits,max(-topup_credits,?),?,?,?,? FROM credit_wallets WHERE user_id=?
 ON CONFLICT(reference_id) DO NOTHING`)
      .bind(
        id,
        params.subCreditsReset ?? null,
        params.topupCreditsDelta ?? 0,
        params.reason,
        params.referenceId,
        JSON.stringify(params.metadata ?? null),
        nowMs,
        params.userId,
      ),
    d1
      .prepare(`UPDATE credit_wallets SET sub_credits=sub_credits+l.delta_sub,topup_credits=topup_credits+l.delta_topup,
 sub_expires_at=CASE WHEN ? THEN ? ELSE sub_expires_at END,plan_tier=coalesce(?,plan_tier),updated_at=?
 FROM credit_ledger AS l WHERE l.id=? AND l.user_id=credit_wallets.user_id`)
      .bind(
        Number(params.subExpiresAt !== undefined),
        params.subExpiresAt ?? null,
        params.planTier ?? null,
        nowMs,
        id,
      ),
  ]);
  return {
    applied: result[0]?.meta.changes === 1,
    snapshot: await readWallet(d1, params.userId, nowMs),
  };
}
