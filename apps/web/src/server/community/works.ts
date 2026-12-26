import type { communityAssets, communityWorks } from '@aigameskills/db';
import { assertChanged, atomic, CommunityError, getRequest, transition } from '@aigameskills/db';
import { z } from 'zod';
export const workInput = z.object({
  slug: z.string().min(1),
  requestId: z.string().optional(),
  title: z.string().trim().min(1).max(160),
  tools: z.array(z.string().trim().min(1).max(64)).min(1).max(20),
  model: z.string().max(128).optional(),
  description: z.string().max(4000).optional(),
  link: z.union([z.url({ protocol: /^https?$/ }), z.literal('')]).optional(),
  gallery: z.boolean().optional(),
  downloads: z.boolean().optional(),
  license: z.string().max(2000).optional(),
});
export type Asset = Omit<typeof communityAssets.$inferSelect, 'work_id'>;
interface Row extends Omit<typeof communityWorks.$inferSelect, 'created'> {
  slug: string;
  name: string;
  request_title: string | null;
  recipient: string | null;
  owner: string | null;
  state: string | null;
  likes: number;
  liked: number;
  media: number;
}
const tag = (name: string) => name.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
function uniqueTools(names: string[]) {
  const tools = new Map<string, string>();
  for (const name of names) if (!tools.has(tag(name))) tools.set(tag(name), name);
  return tools;
}
export const draftChanges = workInput
  .omit({ requestId: true, slug: true })
  .partial()
  .extend({ id: z.string(), revision: z.number().int().nonnegative() });
export async function editDraft(
  db: D1Database,
  user: string,
  changes: z.infer<typeof draftChanges>,
) {
  const w = await findRow(db, changes.id, user);
  if (w.author !== user || w.submitted) throw new CommunityError('Not an editable draft', 403);
  const tools = uniqueTools(changes.tools ?? JSON.parse(w.tools));
  const gallery = w.claim_id
    ? 0
    : w.request_id && changes.gallery !== undefined
      ? Number(changes.gallery) * 3
      : w.gallery;
  const downloads = w.claim_id
    ? 0
    : changes.downloads === undefined
      ? w.downloads
      : Number(changes.downloads) * 3;
  await atomic(db, [
    db
      .prepare(
        `UPDATE community_works SET title=?,description=?,tools=?,model=?,link=?,gallery=?,downloads=?,license=?,revision=revision+1 WHERE id=? AND author=? AND revision=? AND submitted IS NULL`,
      )
      .bind(
        changes.title ?? w.title,
        changes.description ?? w.description,
        JSON.stringify([...tools.values()]),
        changes.model ?? w.model,
        changes.link ?? w.link,
        gallery,
        downloads,
        w.claim_id ? '' : (changes.license?.trim() ?? w.license),
        w.id,
        user,
        changes.revision,
      ),
    assertChanged(db),
    db.prepare('DELETE FROM community_tools WHERE work_id=?').bind(w.id),
    ...Array.from(tools.keys(), (key) =>
      db.prepare('INSERT INTO community_tools VALUES(?,?)').bind(w.id, key),
    ),
  ]);
  return readWork(db, w.id, user);
}
export async function prepareWork(db: D1Database, user: string, input: z.input<typeof workInput>) {
  const w = workInput.parse(input);
  const skill = await db
    .prepare("SELECT id,version FROM skills WHERE slug=? AND status='published'")
    .bind(w.slug)
    .first<{ id: string; version: string }>();
  if (!skill) throw new CommunityError('Skill not found', 404);
  const req = w.requestId ? await getRequest(db, w.requestId) : null;
  if (req && req.skill_id !== skill.id) throw new CommunityError('Wrong skill', 400);
  const paid = !!req?.amount;
  if (
    req &&
    paid &&
    (req.claimant !== user ||
      !['claimed', 'revision'].includes(req.state) ||
      Number(req.deadline) <= Date.now())
  )
    throw new CommunityError('No active claim', 403);
  const names = uniqueTools(w.tools);
  const id = crypto.randomUUID();
  await db.batch([
    db
      .prepare(`INSERT INTO community_works(id,skill_id,skill_version,author,request_id,claim_id,round,title,description,tools,model,link,license,gallery,downloads,created)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(
        id,
        skill.id,
        skill.version,
        user,
        req?.id ?? null,
        req?.claim_id ?? null,
        paid ? (req?.state === 'revision' ? 2 : 1) : null,
        w.title,
        w.description ?? '',
        JSON.stringify([...names.values()]),
        w.model ?? '',
        w.link ?? '',
        paid ? '' : (w.license?.trim() ?? ''),
        paid || (req && w.gallery === false) ? 0 : 3,
        !paid && w.downloads ? 3 : 0,
        Date.now(),
      ),
    ...Array.from(names.keys(), (t) =>
      db.prepare('INSERT INTO community_tools VALUES(?,?)').bind(id, t),
    ),
  ]);
  return readWork(db, id, user);
}
const projection = `SELECT w.*,s.slug,u.name,r.owner,r.state,r.title AS request_title,(SELECT name FROM users WHERE id=r.owner) recipient,CASE r.delivery WHEN 'assets' THEN 1 WHEN 'code' THEN 0
 ELSE s.modalities_json GLOB '*"image"*' OR s.modalities_json GLOB '*"audio"*' OR s.modalities_json GLOB '*"video"*' END AS media,
 (SELECT count(*) FROM community_likes l WHERE l.work_id=w.id) likes,
 EXISTS(SELECT 1 FROM community_likes l WHERE l.work_id=w.id AND l.user_id=?) liked
 FROM community_works w JOIN skills s ON w.skill_id=s.id JOIN users u ON w.author=u.id LEFT JOIN community_requests r ON w.request_id=r.id`;
async function findRow(db: D1Database, id: string, user: string) {
  const row = await db.prepare(`${projection} WHERE w.id=?`).bind(user, id).first<Row>();
  if (!row) throw new CommunityError('Work not found', 404);
  return row;
}
async function present(db: D1Database, row: Row, user: string, admin = false, assets?: Asset[]) {
  const author = user === row.author;
  const participant = author || !!(row.claim_id && row.owner === user);
  const privateAccess = !!row.submitted && (participant || (admin && row.state === 'dispute'));
  const publicView = !!row.submitted && (row.gallery === 3 || (!!row.request_id && !row.claim_id));
  if (!author && !privateAccess && !publicView) throw new CommunityError('Work not found', 404);
  const originals = author || privateAccess || (publicView && row.downloads === 3);
  const files =
    assets ??
    (
      await db
        .prepare('SELECT id,role,mime,name,bytes FROM community_assets WHERE work_id=?')
        .bind(row.id)
        .all<Asset>()
    ).results;
  return {
    id: row.id,
    slug: row.slug,
    version: row.skill_version,
    author: row.name,
    title: row.title,
    description: row.description,
    tools: JSON.parse(row.tools) as string[],
    model: row.model,
    submitted: row.submitted,
    requestId: row.request_id,
    destination:
      row.claim_id && !publicView
        ? { title: row.request_title, recipient: row.recipient }
        : undefined,
    revision: row.revision,
    likes: row.likes,
    liked: !!row.liked,
    link: originals || !row.claim_id ? row.link : '',
    license: originals ? row.license : '',
    gallery: participant ? row.gallery : row.gallery === 3 ? 3 : 0,
    downloads: participant ? row.downloads : row.downloads === 3 ? 3 : 0,
    participant,
    side: author ? 1 : participant ? 2 : 0,
    round: row.round,
    canShare:
      participant &&
      (!row.claim_id || (row.state === 'paid' && row.round === (await lastRound(db, row)))),
    publicView,
    files: files.filter((f) => originals || f.role === 'preview'),
  };
}
async function lastRound(db: D1Database, row: Row) {
  return db
    .prepare('SELECT max(round) FROM community_works WHERE claim_id=? AND submitted IS NOT NULL')
    .bind(row.claim_id)
    .first<number>('max(round)');
}
export async function readWork(db: D1Database, id: string, user: string, admin = false) {
  return present(db, await findRow(db, id, user), user, admin);
}
export type Work = Awaited<ReturnType<typeof readWork>>;
export async function listWorks(
  db: D1Database,
  user: string,
  filter: { slug?: string; tool?: string; requestId?: string; mine?: boolean; offset?: number },
  admin = false,
) {
  const { slug, tool, requestId, mine, offset } = filter;
  const args: (string | number)[] = [user];
  const conditions = ['w.submitted IS NOT NULL'];
  if (mine) {
    conditions.push('w.author=?');
    args.push(user);
  } else if (requestId) {
    conditions.push(
      "w.request_id=? AND (w.claim_id IS NULL OR w.author=? OR r.owner=? OR (? AND r.state='dispute'))",
    );
    args.push(requestId, user, user, Number(admin));
  } else conditions.push('w.gallery=3');
  if (slug) {
    conditions.push('s.slug=?');
    args.push(slug);
  }
  if (tool) {
    conditions.push('w.id IN (SELECT work_id FROM community_tools WHERE tag=?)');
    args.push(tag(tool));
  }
  const rows = (
    await db
      .prepare(
        `${projection} WHERE ${conditions.join(' AND ')} ORDER BY w.submitted DESC,w.id LIMIT 16 OFFSET ?`,
      )
      .bind(...args, offset ?? 0)
      .all<Row>()
  ).results;
  if (!rows.length) return [];
  const files = (
    await db
      .prepare(`SELECT * FROM community_assets WHERE work_id IN (${rows.map(() => '?').join(',')})`)
      .bind(...rows.map((r) => r.id))
      .all<Asset & { work_id: string }>()
  ).results;
  return Promise.all(
    rows.map((r) =>
      present(
        db,
        r,
        user,
        admin,
        files.filter((f) => f.work_id === r.id),
      ),
    ),
  );
}
export async function confirmWork(db: D1Database, user: string, id: string, revision: number) {
  const row = await findRow(db, id, user);
  if (row.author !== user) throw new CommunityError('Not your upload', 403);
  if (row.submitted) return readWork(db, id, user);
  const { files } = await present(db, row, user);
  const preview = files.some((f) => f.role === 'preview');
  const original = files.some((f) => f.role === 'original');
  if (row.gallery && !preview) throw new CommunityError('Add a preview / 请添加站内预览', 400);
  if (row.downloads && (!original || !row.license))
    throw new CommunityError('Original and license required / 请选择原件和许可', 400);
  if (row.claim_id && !original && (row.media || !row.link))
    throw new CommunityError('Upload the original / 请上传交付文件', 400);
  if (!row.claim_id && !preview && !row.link && !row.downloads)
    throw new CommunityError('Add visible content / 请提供可查看的投稿内容', 400);
  const now = Date.now();
  const ops = [
    db
      .prepare(
        'UPDATE community_works SET submitted=? WHERE id=? AND submitted IS NULL AND revision=?',
      )
      .bind(now, id, revision),
    assertChanged(db),
  ];
  if (row.claim_id && row.request_id) {
    const req = await getRequest(db, row.request_id);
    if (req.claim_id !== row.claim_id || row.round !== (req.state === 'revision' ? 2 : 1))
      throw new CommunityError('Claim changed');
    await transition(db, req.id, user, 'deliver', { version: req.version, delivery: ops }, now);
  } else {
    if (row.request_id) {
      const req = await getRequest(db, row.request_id);
      if (req.owner !== user)
        ops.push(
          db
            .prepare(
              `INSERT OR IGNORE INTO community_notices(id,user_id,request_id,action,version,created,retry) VALUES(?,?,?,'contribution',?,?,?)`,
            )
            .bind(crypto.randomUUID(), req.owner, req.id, now, now, now),
        );
    }
    await atomic(db, ops);
  }
  return readWork(db, id, user);
}
export async function permission(
  db: D1Database,
  id: string,
  user: string,
  kind: 'gallery' | 'downloads',
  enable: boolean,
  license = '',
) {
  const w = await readWork(db, id, user);
  if (!w.canShare || !w.submitted) throw new CommunityError('Unavailable', 403);
  const bit = w.round ? w.side : 3;
  let { gallery, downloads } = w;
  let terms = w.license;
  if (kind === 'gallery') {
    if (enable && !w.files.some((f) => f.role === 'preview'))
      throw new CommunityError('Add a preview first', 400);
    gallery = enable ? gallery | bit : 0;
    if (!enable) downloads = 0;
  } else {
    if (
      enable &&
      ((w.round && gallery !== 3) || !license.trim() || !w.files.some((f) => f.role === 'original'))
    )
      throw new CommunityError('Public preview, original and license required', 400);
    if (enable && downloads && license !== terms) throw new CommunityError('License changed');
    downloads = enable ? downloads | bit : 0;
    terms = enable ? license.trim() : '';
  }
  await atomic(db, [
    db
      .prepare(
        'UPDATE community_works SET gallery=?,downloads=?,license=?,revision=revision+1 WHERE id=? AND revision=?',
      )
      .bind(gallery, downloads, terms, id, w.revision),
    assertChanged(db),
  ]);
  return readWork(db, id, user);
}
