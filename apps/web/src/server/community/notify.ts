import { expireRequests, HOUR } from '@aigameskills/db';
import { sendMail } from '../email.ts';
import type { WorkerRuntimeBindings } from '../env-config.ts';
import { cleanupUploads } from './files.ts';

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
  if (!env.EMAIL) return;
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
        const lines = [n.title, subject];
        if (n.deadline) lines.push(`截止时间 / Due · ${new Date(n.deadline).toISOString()}`);
        await sendMail(env.EMAIL, {
          to: n.email,
          subject,
          lines,
          url: url.href,
          action: '查看求助 / View request',
          noticeId: n.id,
        });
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
