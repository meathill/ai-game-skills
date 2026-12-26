import { CommunityError, ensureUserWallet, openRequest, transition } from '@aigameskills/db';
import { z } from 'zod';
import { getSessionUser } from '../auth/better-auth.ts';
import type { WorkerRuntimeBindings } from '../env-config.ts';
import { cliUpload, serveFile, upload } from './files.ts';
import { mark, requestDetail, requests } from './requests.ts';
import { confirmWork, listWorks, permission, prepareWork, readWork, workInput } from './works.ts';

const actionSchema = z.object({
  version: z.number().int(),
  reason: z.string().max(2000).optional(),
});
const newRequest = z.object({
  delivery: z.enum(['assets', 'code', 'auto']).optional(),
  slug: z.string(),
  amount: z.number().int().min(0),
  id: z.uuid(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(5000),
});
const filters = z.object({
  offset: z.coerce.number().int().nonnegative().default(0),
  slug: z.string().optional(),
  tool: z.string().optional(),
  kind: z.string().optional(),
  mine: z.literal('1').optional().transform(Boolean),
});
function result(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'cache-control': 'private, no-store' } });
}
export async function communityApi(req: Request, env: WorkerRuntimeBindings, admin?: string) {
  try {
    const url = new URL(req.url);
    const path = url.pathname.slice(
      admin ? '/admin/api/community/'.length : '/api/v1/community/'.length,
    );
    const [resource, id = '', action = ''] = path.split('/');
    const db = env.DB;
    const get = req.method === 'GET';
    if (!get && req.headers.get('Origin') && req.headers.get('Origin') !== url.origin)
      throw new CommunityError('Origin mismatch', 403);
    if (resource === 'uploads' && req.method === 'POST' && !admin)
      return result(await cliUpload(req, env, id));
    if (admin) {
      if (resource === 'files' && get) return serveFile(env, id, '', true).catch(errorResponse);
      if (resource === 'disputes') {
        if (get && id) return result(await requestDetail(db, '', id, true));
        if (get)
          return result(
            (
              await db
                .prepare(
                  `SELECT id,title,amount,updated FROM community_requests WHERE state='dispute' ORDER BY updated`,
                )
                .all()
            ).results,
          );
        if (req.method === 'POST' && (action === 'award' || action === 'refund'))
          return result(
            await transition(db, id, admin, action, {
              ...actionSchema.parse(await req.json()),
              admin: true,
            }),
          );
      }
      if (resource === 'health' && get) {
        const stats = await db
          .prepare(`SELECT
        (SELECT coalesce(sum(amount),0) FROM bounty_holds WHERE state='held') held,
        (SELECT count(*) FROM community_requests WHERE deadline<=?) overdue,
        (SELECT count(*) FROM community_requests r LEFT JOIN bounty_holds h ON h.request_id=r.id
         WHERE r.amount>0 AND (h.amount IS NULL OR h.amount<>r.amount OR h.state<>CASE
          WHEN r.state='paid' THEN 'paid' WHEN r.state IN ('cancelled','refunded') THEN 'returned' ELSE 'held' END)) mismatches`)
          .bind(Date.now())
          .first();
        return result({
          ...stats,
          mailReady: Boolean(env.MAIL_FROM && env.RESEND_API_KEY),
          paused: env.COMMUNITY_BOUNTIES_PAUSED === 'true',
        });
      }
      if (resource === 'mail' && get)
        return result(
          (
            await db
              .prepare(
                'SELECT action,attempts,count(*) total FROM community_notices WHERE sent IS NULL GROUP BY action,attempts',
              )
              .all()
          ).results,
        );
      throw new CommunityError('Not found', 404);
    }
    const account = await getSessionUser(req, env);
    const user = account?.id ?? '';
    const filter = filters.parse(Object.fromEntries(url.searchParams));
    if (!user && (!get || filter.mine)) throw new CommunityError('Sign in / 请先登录', 401);
    if (get) {
      if (resource === 'files') return await serveFile(env, id, user);
      if (resource === 'works')
        return result(id ? await readWork(db, id, user) : await listWorks(db, user, filter));
      if (resource === 'requests')
        return result(
          id
            ? await requestDetail(db, user, id, false, filter.offset)
            : await requests(db, user, filter),
        );
      if (resource === 'tools')
        return result(
          (
            await db
              .prepare(
                `SELECT min(j.value) label FROM community_works w,json_each(w.tools) j WHERE w.gallery=3 AND submitted IS NOT NULL GROUP BY lower(j.value) ORDER BY count(*) DESC LIMIT 100`,
              )
              .all<{ label: string }>()
          ).results.map((r) => r.label),
        );
      if (resource === 'me' && account) {
        const wallet = await ensureUserWallet(db, user);
        const notices = await db
          .prepare(
            'SELECT n.id,n.request_id,n.action,n.created,n.seen,r.title FROM community_notices n JOIN community_requests r ON r.id=n.request_id WHERE user_id=? ORDER BY n.created DESC LIMIT 40',
          )
          .bind(user)
          .all();
        const held = await db
          .prepare(
            "SELECT coalesce(sum(h.amount),0) held FROM bounty_holds h JOIN community_requests r ON r.id=h.request_id WHERE r.owner=? AND h.state='held'",
          )
          .bind(user)
          .first('held');
        return result({
          id: user,
          verified: account.emailVerified,
          email: account.email,
          available: Math.min(wallet.topupCredits, wallet.availableCredits),
          held,
          notices: notices.results,
        });
      }
      if (resource === 'me') return result(null);
    }
    if (req.method === 'POST') {
      if (resource === 'submissions' && id && action === 'files') {
        const file = await req.arrayBuffer();
        const role = z.enum(['preview', 'original']).parse(url.searchParams.get('role'));
        return result(await upload(env, id, user, role, url.searchParams.get('name') ?? '', file));
      }
      if (!req.headers.get('Content-Type')?.includes('application/json'))
        throw new CommunityError('JSON required', 415);
      const data = await req.json();
      if (resource === 'notifications') {
        await db
          .prepare('UPDATE community_notices SET seen=? WHERE user_id=? AND seen IS NULL')
          .bind(Date.now(), user)
          .run();
        return result({ ok: true });
      }
      if (resource === 'requests') {
        if (!id) {
          const input = newRequest.parse(data);
          if (input.amount && env.COMMUNITY_BOUNTIES_PAUSED === 'true')
            throw new CommunityError('New bounties paused / 暂停发布新悬赏', 503);
          return result(await openRequest(db, user, input));
        }
        if (action === 'participation')
          return result(
            await mark(db, user, id, z.object({ enable: z.boolean() }).parse(data).enable),
          );
        const verb = z
          .enum(['claim', 'cancel', 'accept', 'object', 'resolve', 'decline'])
          .parse(action);
        return result(await transition(db, id, user, verb, actionSchema.parse(data)));
      }
      if (resource === 'submissions') {
        if (!id) return result(await prepareWork(db, user, workInput.parse(data)));
        if (action === 'confirm')
          return result(
            await confirmWork(
              db,
              user,
              id,
              z.object({ revision: z.number().int() }).parse(data).revision,
            ),
          );
      }
      if (resource === 'works' && id) {
        if (action === 'like') {
          const enable = z.object({ enable: z.boolean() }).parse(data).enable;
          const work = await readWork(db, id, user);
          if (!work.publicView) throw new CommunityError('Not public', 403);
          await db
            .prepare(
              enable
                ? 'INSERT OR IGNORE INTO community_likes VALUES(?,?)'
                : 'DELETE FROM community_likes WHERE work_id=? AND user_id=?',
            )
            .bind(id, user)
            .run();
          return result(await readWork(db, id, user));
        }
        if (action === 'permissions') {
          const input = z
            .object({
              kind: z.enum(['gallery', 'downloads']),
              enable: z.boolean(),
              license: z.string().max(2000).optional(),
            })
            .parse(data);
          return result(await permission(db, id, user, input.kind, input.enable, input.license));
        }
      }
    }
    throw new CommunityError('Not found', 404);
  } catch (error) {
    return errorResponse(error);
  }
}
function errorResponse(error: unknown) {
  if (error instanceof CommunityError) return result({ error: error.message }, error.status);
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return result({ error: 'Invalid input / 请检查填写内容' }, 400);
  console.error('Community API', error instanceof Error ? error.name : 'unknown');
  return result({ error: 'Community operation failed' }, 500);
}
