import {
  expireRequests,
  getSkillBySlug,
  grantCreditsIdempotent,
  openRequest,
  seedDatabase,
  transition,
  upsertSkillDefinition,
} from '@aigameskills/db';
import { expect, it, vi } from 'vitest';
import { createInMemoryD1 } from '../../../packages/db/tests/d1-mock.ts';
import { createBetterAuth } from '../src/server/auth/better-auth.ts';
import { communityApi } from '../src/server/community/api.ts';
import { dispatchNotices } from '../src/server/community/notify.ts';
import { confirmWork, permission, prepareWork, readWork } from '../src/server/community/works.ts';

async function setup(paid: boolean, slug = 'pixel-sprite-animator', delivery?: 'assets' | 'code') {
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

  const req = await openRequest(db, 'a', {
    id: 'job',
    title: 'test',
    description: 'foo',
    amount: paid ? 100 : 0,
    delivery,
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

it('A06 纯代码外链允许补交同一地址，首次和再次验收分别留档', async () => {
  const { db, draft, input } = await setup(true, 'godot4-gdscript-idioms');
  await confirmWork(db, 'b', draft.id, 0);
  await transition(db, 'job', 'a', 'object', { version: 2, reason: 'No access' });
  const second = await prepareWork(db, 'b', input);
  await confirmWork(db, 'b', second.id, 0);
  expect(await readWork(db, draft.id, 'a')).toMatchObject({ round: 1, link: input.link });
  expect(await readWork(db, second.id, 'a')).toMatchObject({ round: 2, link: input.link });
  await expireRequests(db, Date.now() + 73 * 3600000);
  await expect(permission(db, second.id, 'b', 'gallery', true)).rejects.toThrow();
});
it('A15 未送达可重试，提醒按状态版本去重', async () => {
  const { db } = await setup(true);
  await db
    .prepare('UPDATE community_requests SET title=? WHERE id=?')
    .bind('A & B <demo>', 'job')
    .run();
  const now = Date.now();
  const send = vi
    .fn()
    .mockRejectedValueOnce(new Error('temporary failure'))
    .mockResolvedValue({ messageId: 'queued' });
  const env = { DB: db, EMAIL: { send } };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    await Promise.all([dispatchNotices(env, now), dispatchNotices(env, now)]);
    await dispatchNotices(env, now + 5);
    expect(send).toHaveBeenCalledTimes(1);
    await dispatchNotices(env, now + 60001);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      from: { name: 'AI Game Skills', email: 'support@mail.aigameskills.com' },
      to: 'a',
      subject: expect.stringContaining('已认领'),
      text: expect.stringContaining('https://aigameskills.com/community?request=job'),
      html: expect.stringContaining('href="https://aigameskills.com/community?request=job"'),
    });
    expect(send.mock.calls[0]?.[0]).toEqual(send.mock.calls[1]?.[0]);
    expect(send.mock.calls[0]?.[0].html).toContain('A &amp; B &lt;demo&gt;');
    expect(send.mock.calls[0]?.[0].text).toContain('A & B <demo>');
    expect(send.mock.calls[0]?.[0].headers['X-AGS-Notice-ID']).toBeTruthy();
    await dispatchNotices(env, now + 13 * 3600000);
    await dispatchNotices(env, now + 14 * 3600000);
    expect(send).toHaveBeenCalledTimes(3);
    expect(
      await db.prepare('SELECT count(*) n FROM community_notices WHERE sent IS NULL').first('n'),
    ).toBe(0);
  } finally {
    warn.mockRestore();
  }
});
it('未配置绑定时保留待发通知，恢复后只发送一次，管理端准确显示状态', async () => {
  const { db } = await setup(true);
  const req = new Request('https://aigameskills.com/admin/api/community/health');
  expect(await (await communityApi(req, { DB: db }, 'admin')).json()).toMatchObject({
    mailReady: false,
  });
  await dispatchNotices({ DB: db });
  const send = vi.fn().mockResolvedValue({ messageId: 'notice-1' });
  const env = { DB: db, EMAIL: { send } };
  expect(await (await communityApi(req, env, 'admin')).json()).toMatchObject({ mailReady: true });
  await dispatchNotices(env);
  await dispatchNotices(env);
  expect(send).toHaveBeenCalledTimes(1);
});
it('A17 弃用不改变版本、安装能力、历史展示或新投稿', async () => {
  const { db, input } = await setup(false);
  const skill = await getSkillBySlug(db, input.slug);
  if (!skill) throw Error('Missing skill');
  await upsertSkillDefinition(db, { ...skill, isDeprecated: true });
  expect(await getSkillBySlug(db, input.slug)).toMatchObject({
    isDeprecated: true,
    version: skill.version,
    id: skill.id,
  });
  expect((await prepareWork(db, 'b', input)).slug).toBe(input.slug);
});

it('混合 Skill 的纯代码需求允许外链，交付要求以发起人的选择为准', async () => {
  const { db, draft } = await setup(true, 'pixel-sprite-animator', 'code');
  await confirmWork(db, 'b', draft.id, 0);
  expect((await readWork(db, draft.id, 'a')).link).toBe('https://example.com/demo');
  const assets = await setup(true, 'godot4-gdscript-idioms', 'assets');
  await expect(confirmWork(assets.db, 'b', assets.draft.id, 0)).rejects.toThrow();
});

it('验证邮件通过 Cloudflare 发送，纯文本保留完整链接，HTML 转义参数', async () => {
  const url = 'https://example.org/api/auth/verify-email?token=local&callbackURL=%2Fcommunity';
  const send = vi.fn().mockResolvedValue({ messageId: 'verification-1' });
  const auth = createBetterAuth(
    {
      DB: createInMemoryD1(),
      EMAIL: { send },
      BETTER_AUTH_SECRET: 'local-only-integration-test-secret-with-sufficient-length',
    },
    'https://example.org',
  );
  const verify = auth.options.emailVerification.sendVerificationEmail;
  await verify({
    user: {
      id: 'test',
      name: 'Test',
      email: 'dev@example.org',
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    url,
    token: 'local',
  });
  const payload = send.mock.calls[0]?.[0];
  expect(payload.from).toEqual({ email: 'support@mail.aigameskills.com', name: 'AI Game Skills' });
  expect(payload.to).toBe('dev@example.org');
  expect(payload.text).toContain(url);
  expect(payload.html).toContain(
    'href="https://example.org/api/auth/verify-email?token=local&amp;callbackURL=%2Fcommunity"',
  );
});
