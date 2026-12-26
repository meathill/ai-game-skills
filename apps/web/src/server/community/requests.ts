import { CommunityError, getRequest, type HelpRequest } from '@aigameskills/db';
import { listWorks } from './works.ts';

type RequestView = HelpRequest & {
  slug: string;
  name: string;
  creator: string | null;
  working: number;
  marked: number;
};
const SELECT_REQUESTS = `SELECT r.*,s.slug,u.name,c.name creator,
 (SELECT COUNT(*) FROM community_participants p WHERE p.request_id=r.id) working,
 EXISTS(SELECT 1 FROM community_participants p WHERE p.request_id=r.id AND p.user_id=?) marked
 FROM community_requests r JOIN users u ON r.owner=u.id JOIN skills s ON s.id=r.skill_id LEFT JOIN users c ON r.claimant=c.id`;

export async function requests(
  db: D1Database,
  user: string,
  filter: { slug?: string; mine?: boolean; offset?: number; kind?: string },
) {
  const query = [
    filter.mine
      ? '(r.owner=? OR r.claimant=? OR r.id IN (SELECT request_id FROM community_participants WHERE user_id=?))'
      : "r.state='open'",
  ];
  const args = [user];
  if (filter.mine) args.push(user, user, user);
  if (filter.slug) {
    query.push('s.slug=?');
    args.push(filter.slug);
  }
  if (filter.kind === 'free') query.push('r.amount=0');
  if (filter.kind === 'paid') query.push('r.amount>0');
  const rows = await db
    .prepare(
      `${SELECT_REQUESTS} WHERE ${query.join(' AND ')} ORDER BY r.updated DESC,r.id LIMIT 16 OFFSET ?`,
    )
    .bind(...args, filter.offset ?? 0)
    .all<RequestView>();
  return rows.results;
}
export async function requestDetail(
  db: D1Database,
  user: string,
  id: string,
  admin = false,
  offset = 0,
) {
  const row = await db
    .prepare(SELECT_REQUESTS + ' WHERE r.id=?')
    .bind(user, id)
    .first<RequestView>();
  if (!row || (admin && row.state !== 'dispute')) throw new CommunityError('Not found', 404);
  const participant = user === row.owner || user === row.claimant || admin;
  const history = participant
    ? (
        await db
          .prepare(
            'SELECT action,reason,created FROM community_events WHERE request_id=? ORDER BY version',
          )
          .bind(id)
          .all<{ action: string; reason: string; created: number }>()
      ).results
    : [];
  return { row, history, works: await listWorks(db, user, { requestId: id, offset }, admin) };
}
export async function mark(db: D1Database, user: string, id: string, enable: boolean) {
  const req = await getRequest(db, id);
  if (req.amount) throw new CommunityError('Not a free request', 400);
  const sql = enable
    ? 'INSERT OR IGNORE INTO community_participants VALUES(?,?)'
    : 'DELETE FROM community_participants WHERE request_id=? AND user_id=?';
  await db.prepare(sql).bind(id, user).run();
  return { enabled: enable };
}
