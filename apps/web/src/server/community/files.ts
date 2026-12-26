import { assertChanged, atomic, CommunityError } from '@aigameskills/db';
import type { WorkerRuntimeBindings } from '../env-config.ts';
import { readWork } from './works.ts';

const PREVIEW_TYPES: Record<string, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  mp4: 'video/mp4',
  webm: 'video/webm',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  txt: 'text/plain',
  gd: 'text/plain',
  ts: 'text/plain',
  cs: 'text/plain',
  js: 'text/plain',
  json: 'text/plain',
};
export const COMMUNITY_PREFIX = 'private-community/';
const MAX_BYTES = 50 * 1024 * 1024;
export async function upload(
  env: WorkerRuntimeBindings,
  id: string,
  user: string,
  role: 'preview' | 'original',
  filename: string,
  data: ArrayBuffer,
) {
  const db = env.DB;
  const name = filename.split(/[\\/]/).pop()?.trim();
  if (!name || name.length > 180 || !data.byteLength || data.byteLength > MAX_BYTES)
    throw new CommunityError('Invalid file (max 50 MiB)', 400);
  const mime =
    role === 'preview'
      ? PREVIEW_TYPES[name.split('.').pop()?.toLowerCase() ?? '']
      : 'application/octet-stream';
  if (!mime)
    throw new CommunityError(
      'Use PNG, JPG, WebP, GIF, MP4, WebM, MP3, WAV, OGG or plain text for preview',
      400,
    );
  if (!env.BUCKET) throw new CommunityError('Storage not configured', 503);
  const work = await readWork(db, id, user);
  const addingPreview =
    !!work.submitted && work.canShare && work.side === 1 && role === 'preview' && !work.gallery;
  if (work.side !== 1 || work.files.length >= 16 || (work.submitted && !addingPreview))
    throw new CommunityError('Upload unavailable', 403);
  const file = crypto.randomUUID();
  const key = COMMUNITY_PREFIX + file;
  await env.BUCKET.put(key, data);
  try {
    // 对已完成的私密交付只能补展示预览，不能替换原件或已同意的版本。
    await atomic(db, [
      db
        .prepare(
          `UPDATE community_works SET revision=revision+1 WHERE id=? AND author=? AND revision=? AND (submitted IS NULL OR (? AND gallery=0))`,
        )
        .bind(id, user, work.revision, Number(addingPreview)),
      assertChanged(db),
      db
        .prepare(
          'INSERT INTO community_assets(id,work_id,role,name,mime,bytes) VALUES(?,?,?,?,?,?)',
        )
        .bind(file, id, role, name, mime, data.byteLength),
    ]);
  } catch (error) {
    if (!(await db.prepare('SELECT 1 FROM community_assets WHERE id=?').bind(file).first()))
      await env.BUCKET.delete(key);
    throw error;
  }
  return { id: file, revision: work.revision + 1 };
}
export async function serveFile(
  env: WorkerRuntimeBindings,
  file: string,
  user: string,
  admin = false,
) {
  const id = await env.DB.prepare('SELECT work_id FROM community_assets WHERE id=?')
    .bind(file)
    .first<string>('work_id');
  if (!id || !env.BUCKET) throw new CommunityError('Unavailable', 404);
  const w = await readWork(env.DB, id, user, admin);
  const asset = w.files.find((f) => f.id === file);
  if (!asset) throw new CommunityError('Unavailable', 404);
  const object = await env.BUCKET.get(COMMUNITY_PREFIX + file);
  if (!object) throw new CommunityError('Unavailable', 404);
  return new Response(object.body, {
    headers: {
      'Content-Type': asset.mime,
      'Content-Length': String(object.size),
      'Content-Disposition': `${asset.role === 'original' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(asset.name)}`,
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  });
}
async function digest(value: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, '0')).join('');
}
export async function uploadGrant(db: D1Database, id: string, user: string) {
  const w = await readWork(db, id, user);
  if (w.side !== 1 || w.submitted) throw new CommunityError('Not a draft', 403);
  const token = crypto.randomUUID() + crypto.randomUUID();
  const expires = Date.now() + 10 * 60000;
  await db
    .prepare('INSERT INTO community_grants VALUES(?,?,?)')
    .bind(await digest(token), id, expires)
    .run();
  return { token, expires, submission: id };
}
export async function cliUpload(req: Request, env: WorkerRuntimeBindings, id: string) {
  const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new CommunityError('Grant required', 401);
  const hash = await digest(token);
  const db = env.DB;
  const owner = await db
    .prepare(
      `SELECT w.author FROM community_works w JOIN community_grants g ON w.id=g.work_id WHERE w.id=? AND g.digest=? AND g.expires>? AND w.submitted IS NULL`,
    )
    .bind(id, hash, Date.now())
    .first<string>('author');
  if (!owner) throw new CommunityError('Invalid upload grant', 403);
  const form = await req.formData();
  const entries = [...form.entries()];
  if (!entries.length || entries.length > 16) throw new CommunityError('Invalid files', 400);
  await atomic(db, [
    db.prepare('DELETE FROM community_grants WHERE digest=? AND expires>?').bind(hash, Date.now()),
    assertChanged(db),
  ]);
  const files = [];
  for (const [role, item] of entries) {
    if ((role !== 'original' && role !== 'preview') || typeof item === 'string')
      throw new CommunityError('Invalid file', 400);
    files.push(await upload(env, id, owner, role, item.name, await item.arrayBuffer()));
  }
  return { files };
}
export async function cleanupUploads(env: WorkerRuntimeBindings, now: number) {
  const db = env.DB;
  await db.prepare('DELETE FROM community_grants WHERE expires<=?').bind(now).run();
  const expired = await db
    .prepare('SELECT id FROM community_works WHERE submitted IS NULL AND created<? LIMIT 20')
    .bind(now - 7 * 86400000)
    .all<{ id: string }>();
  for (const row of expired.results) {
    const ids = await db
      .prepare('SELECT id FROM community_assets WHERE work_id=?')
      .bind(row.id)
      .all<{ id: string }>();
    const deleted = await db
      .prepare('DELETE FROM community_works WHERE id=? AND submitted IS NULL')
      .bind(row.id)
      .run();
    if (deleted.meta.changes && ids.results.length)
      await env.BUCKET?.delete(ids.results.map((f) => COMMUNITY_PREFIX + f.id));
  }
}
