import { seedDatabase } from '@aigameskills/db';
import { expect, it, vi } from 'vitest';
import { uploadFiles } from '../../../packages/cli/src/upload.ts';
import { createInMemoryD1 } from '../../../packages/db/tests/d1-mock.ts';
import { ensureDatabaseBootstrapped } from '../src/server/bootstrap.ts';
import { cliUpload, serveFile } from '../src/server/community/files.ts';
import { handleMcp } from '../src/server/community/mcp.ts';
import { readWork } from '../src/server/community/works.ts';

it('远程 MCP 与 CLI 共享清单，旧确认失效，单次凭证不能重用', async () => {
  const db = createInMemoryD1();
  await seedDatabase(db);
  await db
    .prepare(
      "INSERT INTO users(id,name,email,email_verified,created_at,updated_at) VALUES('a','a','a',1,1,1)",
    )
    .run();
  const env = { DB: db, BUCKET: { put: vi.fn(async () => ({})) } as unknown as R2Bucket };
  async function call<T>(name: string, args: object) {
    const response = await handleMcp(
      new Request('https://example.org/mcp', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name, arguments: args },
        }),
      }),
      env,
      'a',
    );
    const json = (await response.json()) as {
      result: { isError?: boolean; content: [{ text: string }] };
    };
    if (json.result.isError) throw Error(json.result.content[0].text);
    return JSON.parse(json.result.content[0].text) as T;
  }
  const { id } = await call<{ id: string }>('prepare_submission', {
    slug: 'pixel-sprite-animator',
    tools: ['Aseprite'],
    title: 'Corgi',
  });
  await call('attach_file', { id, role: 'preview', name: 'demo.txt', base64: btoa('preview') });
  const { token } = await call<{ token: string }>('create_upload_grant', { id });
  async function send(input: RequestInfo | URL, init?: RequestInit) {
    return Response.json(await cliUpload(new Request(input, init), env, id));
  }
  const args = [id, '--original', import.meta.filename];
  await uploadFiles(args, token, send);
  await expect(uploadFiles(args, token, send)).rejects.toThrow();
  await expect(call('confirm_submission', { id, revision: 1, confirmed: true })).rejects.toThrow();
  await call('edit_submission', {
    id,
    revision: 2,
    tools: ['Stable Diffusion', 'Aseprite'],
    title: 'Fixed label',
  });
  const work = await readWork(db, id, 'a');
  expect(work.revision).toBe(3);
  expect(work.tools).toEqual(['Stable Diffusion', 'Aseprite']);
  await expect(call('confirm_submission', { id, revision: 2, confirmed: true })).rejects.toThrow();
  const file = work.files.find((f) => f.role === 'original');
  expect(file).toBeDefined();
  await expect(readWork(db, id, '')).rejects.toThrow();
  for (let i = 0; i < 2; i++)
    await call('confirm_submission', { id, revision: 3, confirmed: true });
  expect((await readWork(db, id, '')).files).toHaveLength(1);
  await expect(serveFile(env, file?.id ?? '', '')).rejects.toThrow();
  expect(env.BUCKET.put).toHaveBeenCalledTimes(2);
});
it.each([0, 1, 3, 4, 5])('初始化或升级至社区迁移，保留旧库 %i', async (count) => {
  const db = createInMemoryD1(count);
  if (count)
    await db
      .prepare(
        "INSERT INTO users(id,name,email,email_verified,created_at,updated_at) VALUES('a','a','a',1,1,1)",
      )
      .run();
  await ensureDatabaseBootstrapped(db);
  await ensureDatabaseBootstrapped(db);
  expect(await db.prepare('SELECT count(*) total FROM community_works').first('total')).toBe(0);
  if (count) expect(await db.prepare('SELECT id FROM users').first('id')).toBe('a');
});
