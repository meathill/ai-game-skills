import { ensureUserWallet } from './ledger.ts';
export const HOUR = 3600000;
export class CommunityError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}
export interface HelpRequest {
  id: string;
  skill_id: string;
  owner: string;
  delivery: 'assets' | 'code' | 'auto';
  title: string;
  description: string;
  amount: number;
  state:
    | 'open'
    | 'resolved'
    | 'claimed'
    | 'review'
    | 'revision'
    | 'review2'
    | 'dispute'
    | 'paid'
    | 'refunded'
    | 'cancelled';
  claimant: string | null;
  claim_id: string | null;
  deadline: number | null;
  version: number;
  created: number;
  updated: number;
}
export function assertChanged(db: D1Database) {
  return db.prepare('INSERT INTO community_assertions SELECT 0 WHERE changes()<>1');
}
export async function atomic(db: D1Database, statements: D1PreparedStatement[]) {
  try {
    await db.batch(statements);
  } catch (err) {
    if (/community_conflict|community_assertions|UNIQUE constraint/i.test(String(err)))
      throw new CommunityError('State changed. Refresh and retry.');
    throw err;
  }
}
export async function getRequest(db: D1Database, id: string) {
  const row = await db
    .prepare('SELECT * FROM community_requests WHERE id=?')
    .bind(id)
    .first<HelpRequest>();
  if (!row) throw new CommunityError('Request not found', 404);
  return row;
}
async function verified(db: D1Database, user: string) {
  if (!(await db.prepare('SELECT 1 FROM users WHERE id=? AND email_verified=1').bind(user).first()))
    throw new CommunityError('Verify your email first', 403);
  await ensureUserWallet(db, user);
}
function record(
  db: D1Database,
  row: HelpRequest,
  actor: string,
  action: string,
  reason: string,
  now: number,
) {
  const event = db
    .prepare(
      'INSERT INTO community_events(id,request_id,version,action,actor,reason,created) VALUES(?,?,?,?,?,?,?)',
    )
    .bind(crypto.randomUUID(), row.id, row.version, action, actor, reason, now);
  const notices = [...new Set([row.owner, row.claimant])]
    .filter((id): id is string => !!id && id !== actor)
    .map((user) =>
      db
        .prepare(
          'INSERT INTO community_notices(id,user_id,request_id,action,version,created,retry) VALUES(?,?,?,?,?,?,?)',
        )
        .bind(crypto.randomUUID(), user, row.id, action, row.version, now, now),
    );
  return [event, ...notices];
}
function ledger(
  db: D1Database,
  id: string,
  user: string,
  delta: number,
  reason: string,
  now: number,
) {
  return db
    .prepare(
      `INSERT INTO credit_ledger(id,user_id,delta_sub,delta_topup,reason,reference_id,created_at) VALUES(?,?,0,?,?,?,?)`,
    )
    .bind(
      crypto.randomUUID(),
      user,
      delta,
      reason,
      'bounty:' + id + (delta < 0 ? ':hold' : ':close'),
      now,
    );
}
type NewRequest = {
  delivery?: HelpRequest['delivery'];
  id: string;
  slug: string;
  amount: number;
  title: string;
  description: string;
};
export async function openRequest(
  db: D1Database,
  user: string,
  input: NewRequest,
  now = Date.now(),
) {
  const { id, slug, amount, title, description, delivery = 'auto' } = input;
  if (!Number.isSafeInteger(amount) || amount < 0 || !title.trim() || !description.trim())
    throw new CommunityError('Invalid request', 400);
  const skill = await db
    .prepare("SELECT id FROM skills WHERE slug=? AND status='published'")
    .bind(slug)
    .first<string>('id');
  if (!skill) throw new CommunityError('Skill not found', 404);
  const prev = await db
    .prepare('SELECT * FROM community_requests WHERE id=?')
    .bind(id)
    .first<HelpRequest>();
  if (prev) {
    if (
      prev.owner === user &&
      prev.amount === amount &&
      prev.delivery === delivery &&
      prev.skill_id === skill &&
      prev.title === title &&
      prev.description === description
    )
      return prev;
    throw new CommunityError('Request ID already used');
  }
  const ops = [
    db
      .prepare(
        'INSERT INTO community_requests(id,skill_id,owner,title,description,amount,created,updated,delivery) VALUES(?,?,?,?,?,?,?,?,?)',
      )
      .bind(id, skill, user, title, description, amount, now, now, delivery),
  ];
  if (amount) {
    await verified(db, user);
    ops.push(
      db
        .prepare(`UPDATE credit_wallets SET topup_credits=topup_credits-?,updated_at=? WHERE user_id=? AND topup_credits>=?
 AND topup_credits+(CASE WHEN sub_expires_at IS NULL OR sub_expires_at>? THEN sub_credits ELSE 0 END)-reserved_credits>=?`)
        .bind(amount, now, user, amount, now, amount),
      assertChanged(db),
      db.prepare('INSERT INTO bounty_holds(request_id,amount) VALUES(?,?)').bind(id, amount),
      ledger(db, id, user, -amount, 'bounty_hold', now),
    );
  }
  await atomic(db, ops);
  return getRequest(db, id);
}
export type RequestAction =
  | 'claim'
  | 'cancel'
  | 'accept'
  | 'object'
  | 'resolve'
  | 'decline'
  | 'award'
  | 'refund'
  | 'deliver'
  | 'expire';
interface TransitionOptions {
  version: number;
  reason?: string;
  delivery?: D1PreparedStatement[];
  admin?: boolean;
}
export async function transition(
  db: D1Database,
  id: string,
  actor: string,
  action: RequestAction,
  options: TransitionOptions,
  now = Date.now(),
) {
  const row = await getRequest(db, id);
  const { state, amount, owner, version } = row;
  if (version !== options.version) throw new CommunityError('Stale request');
  const isOwner = actor === owner;
  const isDue = row.deadline !== null && row.deadline <= now;
  const reviewing = state === 'review' || state === 'review2';
  let next: HelpRequest['state'];
  let claimant = row.claimant;
  let claimId = row.claim_id;
  let hours = 0;
  const reason = options.reason?.trim() ?? '';
  if (isDue && action !== 'expire') throw new CommunityError('Deadline passed');
  if (!amount && action === 'resolve' && isOwner && state === 'open') next = 'resolved';
  else if (!amount) throw new CommunityError('Not a bounty', 400);
  else if (action === 'claim' && state === 'open' && !isOwner) {
    await verified(db, actor);
    claimant = actor;
    claimId = crypto.randomUUID();
    next = 'claimed';
    hours = 24;
  } else if (action === 'cancel' && isOwner && state === 'open') next = 'cancelled';
  else if (
    action === 'deliver' &&
    actor === claimant &&
    options.delivery?.length &&
    (state === 'claimed' || state === 'revision')
  ) {
    next = state === 'claimed' ? 'review' : 'review2';
    hours = 72;
  } else if (action === 'object' && isOwner && reviewing && reason) {
    next = state === 'review' ? 'revision' : 'dispute';
    hours = next === 'revision' ? 48 : 0;
  } else if (action === 'accept' && isOwner && reviewing) next = 'paid';
  else if (action === 'decline' && actor === claimant && state === 'revision') next = 'refunded';
  else if (
    options.admin &&
    state === 'dispute' &&
    reason &&
    (action === 'award' || action === 'refund')
  )
    next = action === 'award' ? 'paid' : 'refunded';
  else if (action === 'expire' && isDue && actor === 'system') {
    if (state === 'claimed') {
      next = 'open';
      claimant = null;
      claimId = null;
    } else if (state === 'revision') next = 'refunded';
    else if (reviewing) next = 'paid';
    else throw new CommunityError('No deadline');
  } else throw new CommunityError('Action unavailable', 403);
  const ops = [
    db
      .prepare(
        `UPDATE community_requests SET state=?,claimant=?,claim_id=?,deadline=?,updated=?,version=version+1 WHERE id=? AND version=? AND state=?`,
      )
      .bind(next, claimant, claimId, hours ? now + hours * HOUR : null, now, id, version, state),
    assertChanged(db),
  ];
  if (action === 'deliver') ops.push(...(options.delivery ?? []));
  if (next === 'paid' || next === 'refunded' || next === 'cancelled') {
    const to = next === 'paid' ? claimant : owner;
    if (!to) throw new CommunityError('No recipient');
    ops.push(
      db
        .prepare(
          "UPDATE bounty_holds SET state=?,recipient=? WHERE request_id=? AND state='held' AND amount=?",
        )
        .bind(next === 'paid' ? 'paid' : 'returned', to, id, amount),
      assertChanged(db),
      db
        .prepare(
          'UPDATE credit_wallets SET topup_credits=topup_credits+?,updated_at=? WHERE user_id=?',
        )
        .bind(amount, now, to),
      assertChanged(db),
      ledger(db, id, to, amount, next === 'paid' ? 'bounty_award' : 'bounty_return', now),
    );
  }
  ops.push(
    ...record(
      db,
      { ...row, claimant: claimant ?? row.claimant, version: version + 1 },
      actor,
      next,
      reason,
      now,
    ),
  );
  await atomic(db, ops);
  return getRequest(db, id);
}
export async function expireRequests(db: D1Database, now = Date.now()) {
  const due = await db
    .prepare(
      'SELECT id,version FROM community_requests WHERE deadline<=? ORDER BY deadline LIMIT 25',
    )
    .bind(now)
    .all<Pick<HelpRequest, 'id' | 'version'>>();
  for (const req of due.results) {
    try {
      await transition(db, req.id, 'system', 'expire', req, now);
    } catch (error) {
      if (
        !(error instanceof CommunityError) ||
        (await getRequest(db, req.id)).version === req.version
      )
        throw error;
    }
  }
}
