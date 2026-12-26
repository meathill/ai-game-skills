import { describe, expect, it } from 'vitest';
import { expireRequests, getRequest, openRequest, transition } from '../src/community.ts';
import {
  ensureUserWallet,
  grantCreditsIdempotent,
  reserveMana,
  settleMana,
} from '../src/ledger.ts';
import { seedDatabase } from '../src/seed/index.ts';
import { createInMemoryD1 } from './d1-mock.ts';

async function fixture() {
  const db = createInMemoryD1();
  await seedDatabase(db);
  const slug = await db.prepare('SELECT slug FROM skills LIMIT 1').first<string>('slug');
  if (!slug) throw new Error('Missing fixtures');
  for (const id of ['alice', 'bob', 'chris']) {
    await db
      .prepare(
        'INSERT INTO users(id,name,email,email_verified,created_at,updated_at) VALUES(?,?,?,1,1,1)',
      )
      .bind(id, id, id + '@example.org')
      .run();
    await ensureUserWallet(db, id);
  }
  const grant = (amount: number, ref: string) =>
    grantCreditsIdempotent(db, {
      userId: 'alice',
      reason: 'topup_grant',
      referenceId: ref,
      topupCreditsDelta: amount,
    });
  const create = (amount = 100) =>
    openRequest(
      db,
      'alice',
      { slug, amount, title: 'pixel', description: '32px', id: crypto.randomUUID() },
      1,
    );
  return { db, grant, create, slug };
}
describe('社区账本', () => {
  it('A01–03 邮箱、永久余额和并发约束', async () => {
    const { db, grant, create } = await fixture();
    await expect(create(1)).rejects.toThrow();
    await Promise.all([grant(100, 'a'), grant(50, 'b')]);
    expect((await ensureUserWallet(db, 'alice')).topupCredits).toBe(150);
    await db.prepare("UPDATE users SET email_verified=0 WHERE id='alice'").run();
    await expect(create()).rejects.toThrow();
    await db.prepare("UPDATE users SET email_verified=1 WHERE id='alice'").run();
    const results = await Promise.allSettled([create(), create()]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((await ensureUserWallet(db, 'alice')).topupCredits).toBe(50);
  });
  it('A04–05 认领唯一，超时换人，不多冻，不接受过期操作', async () => {
    const { db, grant, create } = await fixture();
    await grant(100, 'a');
    const req = await create();
    const claim = (actor: string) => transition(db, req.id, actor, 'claim', { version: 0 }, 100);
    const results = await Promise.allSettled([claim('bob'), claim('chris')]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const deadline = 100 + 86400000;
    await expireRequests(db, deadline);
    const reopened = await getRequest(db, req.id);
    expect(reopened.state).toBe('open');
    expect(reopened.claimant).toBeNull();
    await expect(claim('bob')).rejects.toThrow();
    await transition(db, req.id, 'alice', 'cancel', { version: reopened.version }, deadline + 1);
    expect((await ensureUserWallet(db, 'alice')).topupCredits).toBe(100);
  });
  it('A16 AI 扣费和充值不能覆盖彼此，重复结算只扣一次', async () => {
    const { db, grant } = await fixture();
    await grant(150, 'a');
    await reserveMana(db, { userId: 'alice', amount: 80 });
    const settle = () =>
      settleMana(db, { userId: 'alice', actualAmount: 80, reservedAmount: 80, requestId: 'q' });
    await Promise.all([grant(25, 'b'), settle(), settle()]);
    expect(await ensureUserWallet(db, 'alice')).toMatchObject({
      subCredits: 0,
      topupCredits: 145,
      reservedCredits: 0,
    });
  });
});

const hour = 3600000;
async function received() {
  const { db, grant, create } = await fixture();
  await grant(100, 'a');
  const { id } = await create();
  await transition(db, id, 'bob', 'claim', { version: 0 }, 1);
  const deliver = (version: number, time: number) =>
    transition(db, id, 'bob', 'deliver', { version, delivery: [db.prepare('SELECT 1')] }, time);
  await deliver(1, 10);
  const dispute = () =>
    transition(db, id, 'alice', 'object', { reason: '6/8', version: 2 }, 10 + 71 * hour);
  return { db, id, deliver, dispute };
}
it('A07 两条验收路径只发奖一次', async () => {
  const { db, id } = await received();
  await Promise.allSettled([
    transition(db, id, 'alice', 'accept', { version: 2 }, 11),
    expireRequests(db, 10 + 72 * hour),
  ]);
  expect((await getRequest(db, id)).state).toBe('paid');
  expect((await ensureUserWallet(db, 'bob')).topupCredits).toBe(100);
});
it.each(['decline', 'expire'] as const)(
  'A08–09 首次异议使原计时失效，%s 退回一次',
  async (action) => {
    const { db, id, dispute } = await received();
    const { deadline } = await dispute();
    await expireRequests(db, 10 + 72 * hour);
    expect((await getRequest(db, id)).state).toBe('revision');
    if (!deadline) throw new Error('Missing deadline');
    if (action === 'decline') await transition(db, id, 'bob', action, { version: 3 }, deadline - 1);
    await expireRequests(db, deadline);
    expect((await getRequest(db, id)).state).toBe('refunded');
    expect((await ensureUserWallet(db, 'alice')).topupCredits).toBe(100);
  },
);
it.each([true, false])('A10–11 补交后异议 %s', async (disputed) => {
  const { db, id, dispute, deliver } = await received();
  await dispute();
  const time = 10 + 90 * hour;
  const review = await deliver(3, time);
  expect(review.deadline).toBe(time + 72 * hour);
  if (disputed) {
    await transition(db, id, 'alice', 'object', { version: 4, reason: 'still wrong' }, time + 1);
    await expireRequests(db, time + 73 * hour);
    expect((await getRequest(db, id)).state).toBe('dispute');
    const decide = (action: 'award' | 'refund') =>
      transition(db, id, 'ops', action, { version: 5, admin: true, reason: 'checked' });
    const results = await Promise.allSettled([decide('award'), decide('refund')]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  } else await expireRequests(db, time + 72 * hour);
  expect(
    (await ensureUserWallet(db, 'alice')).topupCredits +
      (await ensureUserWallet(db, 'bob')).topupCredits,
  ).toBe(100);
});
