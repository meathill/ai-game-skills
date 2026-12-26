import { grantCreditsIdempotent, openRequest, seedDatabase, transition } from '@aigameskills/db';
import { expect, it } from 'vitest';
import { createInMemoryD1 } from '../../../packages/db/tests/d1-mock.ts';
import { confirmWork, permission, prepareWork, readWork } from '../src/server/community/works.ts';

async function setup(paid: boolean) {
  const db = createInMemoryD1();
  await seedDatabase(db);
  for (const id of ['a', 'b', 'c'])
    await db
      .prepare(
        'INSERT INTO users(id,name,email,email_verified,created_at,updated_at) VALUES(?,?,?,1,1,1)',
      )
      .bind(id, id, id)
      .run();
  await grantCreditsIdempotent(db, {
    userId: 'a',
    referenceId: 'gift',
    reason: 'topup_grant',
    topupCreditsDelta: 100,
  });
  const slug = 'pixel-sprite-animator';
  const req = await openRequest(db, 'a', {
    id: 'job',
    title: 'test',
    description: 'foo',
    amount: paid ? 100 : 0,
    slug,
  });
  if (paid) await transition(db, req.id, 'b', 'claim', { version: 0 });
  const input = {
    requestId: req.id,
    slug,
    title: 'sprite',
    tools: ['ChatGPT', 'chatgpt'],
    link: 'https://example.com/demo',
  };
  const draft = await prepareWork(db, 'b', input);
  return { db, draft, input };
}
it('未同步的无偿作品可在原帖阅读，已解决仍可投稿', async () => {
  const { db, input } = await setup(false);
  await transition(db, 'job', 'a', 'resolve', { version: 0 });
  const draft = await prepareWork(db, 'c', { ...input, gallery: false });
  await confirmWork(db, 'c', draft.id, 0);
  expect(await readWork(db, draft.id, 'a')).toMatchObject({ gallery: 0, tools: ['ChatGPT'] });
});
it('A06 A12 A13 A14 双方同意展示和下载，单方撤回', async () => {
  const { db, draft } = await setup(true);
  await expect(confirmWork(db, 'b', draft.id, 0)).rejects.toThrow();
  await db
    .prepare(
      "INSERT INTO community_assets VALUES('file',?,'original','atlas.png','image/png',100),('image',?,'preview','p.png','image/png',20)",
    )
    .bind(draft.id, draft.id)
    .run();
  await confirmWork(db, 'b', draft.id, 0);
  await expect(readWork(db, draft.id, 'c')).rejects.toThrow();
  await transition(db, 'job', 'a', 'accept', { version: 2 });
  await permission(db, draft.id, 'b', 'gallery', true);
  await expect(readWork(db, draft.id, 'c')).rejects.toThrow();
  await permission(db, draft.id, 'a', 'gallery', true);
  expect((await readWork(db, draft.id, 'c')).files).toHaveLength(1);
  for (const id of ['a', 'b']) await permission(db, draft.id, id, 'downloads', true, 'MIT');
  expect((await readWork(db, draft.id, 'c')).files).toHaveLength(2);
  await permission(db, draft.id, 'a', 'gallery', false);
  await expect(readWork(db, draft.id, 'c')).rejects.toThrow();
  expect((await readWork(db, draft.id, 'a')).files).toHaveLength(2);
});
