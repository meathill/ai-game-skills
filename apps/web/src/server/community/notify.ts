import { expireRequests, HOUR } from '@aigameskills/db';
import type { WorkerRuntimeBindings } from '../env-config.ts';
import { cleanupUploads } from './files.ts';
export async function sendMail(
  env: WorkerRuntimeBindings,
  to: string,
  subject: string,
  text: string,
  key: string,
) {
  if (!env.MAIL_FROM || !env.RESEND_API_KEY) throw new Error('Mail service not configured');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }),
  });
  if (!res.ok) throw new Error(`Mail provider HTTP ${res.status}`);
}
const labels: Record<string, string> = {
  claimed: '已认领 / Claimed',
  review: '等待验收 / Review',
  revision: '等待补交 / Revision requested',
  review2: '再次验收 / Review revision',
  open: '重新开放 / Reopened',
  paid: '已发奖 / Paid',
  cancelled: '已取消 / Cancelled',
  refunded: '已退款 / Refunded',
  dispute: '待裁决 / Disputed',
  reminder: '即将到期 / Deadline approaching',
  contribution: '新投稿 / Contribution',
};
export async function dispatchNotices(env: WorkerRuntimeBindings, now = Date.now()) {
  const db = env.DB;
  await db
    .prepare(`INSERT OR IGNORE INTO community_notices(id,user_id,request_id,action,version,created,retry)
 SELECT lower(hex(randomblob(16))),CASE WHEN state IN ('claimed','revision') THEN claimant ELSE owner END,id,'reminder',version,?,?
 FROM community_requests WHERE deadline>? AND deadline<=?`)
    .bind(now, now, now, now + 12 * HOUR)
    .run();
  if (!env.MAIL_FROM || !env.RESEND_API_KEY) return;
  const pending = await db
    .prepare(`SELECT n.id,n.action,n.request_id,n.attempts,n.version,r.version current_version,r.title,r.deadline,u.email
 FROM community_notices n JOIN users u ON u.id=n.user_id JOIN community_requests r ON r.id=n.request_id
 WHERE n.sent IS NULL AND n.retry<=? AND u.email_verified=1 ORDER BY n.retry LIMIT 20`)
    .bind(now)
    .all<{
      id: string;
      action: string;
      request_id: string;
      version: number;
      current_version: number;
      title: string;
      email: string;
      deadline: number | null;
      attempts: number;
    }>();
  for (const n of pending.results) {
    const locked = await db
      .prepare(
        'UPDATE community_notices SET retry=?,attempts=attempts+1 WHERE id=? AND retry<=? AND sent IS NULL',
      )
      .bind(now + 60000 * Math.min(60, 2 ** n.attempts), n.id, now)
      .run();
    if (!locked.meta.changes) continue;
    try {
      if (n.version === n.current_version || n.action === 'contribution') {
        const subject = labels[n.action] ?? n.action;
        const url = new URL('/community', env.SITE_URL ?? 'https://aigameskills.com');
        url.searchParams.set('request', n.request_id);
        await sendMail(
          env,
          n.email,
          `AI Game Skills · ${subject}`,
          `${n.title}\n${subject}\n${n.deadline ? new Date(n.deadline).toISOString() : ''}\n${url.href}`,
          n.id,
        );
      }
      await db.prepare('UPDATE community_notices SET sent=? WHERE id=?').bind(now, n.id).run();
    } catch {
      console.warn('Community mail retry', n.id);
    }
  }
}
export async function scheduledCommunity(env: WorkerRuntimeBindings, now: number) {
  await expireRequests(env.DB, now);
  await dispatchNotices(env, now);
  if (new Date(now).getUTCMinutes() === 0) await cleanupUploads(env, now);
}
