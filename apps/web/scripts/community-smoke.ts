// 仅在本地 Vite 与本地 D1 中创建模拟账号，验证真实 MCP 会话和 CLI。
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { Detail, Viewer, Work } from '../src/components/community/shared.tsx';

const origin = 'http://localhost:3000';
const api = '/api/v1/community/';
const redirect = 'http://127.0.0.1:49123/return';
const slug = 'pixel-sprite-animator';
async function http(path: string, body?: object, cookie = '') {
  const form = body instanceof URLSearchParams;
  const res = await fetch(origin + path, {
    method: body ? 'POST' : 'GET',
    redirect: 'manual',
    headers: {
      origin,
      cookie,
      'content-type': form ? 'application/x-www-form-urlencoded' : 'application/json',
    },
    body: form ? body : body ? JSON.stringify(body) : undefined,
  });
  if (res.status >= 400) throw Error(`${path.split('?')[0]} HTTP ${res.status}`);
  return res;
}
function cookies(res: Response) {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
}
async function viewer(cookie: string) {
  return (await http(`${api}me`, undefined, cookie)).json() as Promise<Viewer>;
}
async function signup() {
  const name = `playtest-${randomUUID().slice(0, 7)}`;
  const res = await http('/api/auth/sign-up/email', {
    email: `${name}@example.org`,
    password: randomUUID(),
    name,
  });
  const cookie = cookies(res);
  const me = await viewer(cookie);
  assert.ok(me?.id && /^[a-zA-Z0-9_-]+$/.test(me.id));
  return { cookie, id: me.id };
}
const creator = await signup();
console.log('Session OK');
const { client_id } = (await (
  await http('/oauth/register', {
    client_name: 'Local smoke',
    redirect_uris: [redirect],
    token_endpoint_auth_method: 'none',
    response_types: ['code'],
    grant_types: ['authorization_code'],
  })
).json()) as { client_id: string };
const verifier = randomBytes(48).toString('base64url');
const params = new URLSearchParams({
  client_id,
  redirect_uri: redirect,
  scope: 'community:creator',
  response_type: 'code',
  state: randomUUID(),
  code_challenge_method: 'S256',
  code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  resource: `${origin}/mcp`,
});
const page = await http(`/authorize?${params}`, undefined, creator.cookie);
const handle = (await page.text()).match(/name="handle" value="([^"]+)"/)?.[1];
assert.ok(handle);
const consent = await http(
  '/authorize',
  new URLSearchParams({ handle, decision: 'approve' }),
  `${creator.cookie}; ${cookies(page)}`,
);
const code = new URL(consent.headers.get('location') ?? origin).searchParams.get('code');
assert.ok(code);
const { access_token } = (await (
  await http(
    '/oauth/token',
    new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id,
      code_verifier: verifier,
      redirect_uri: redirect,
      resource: `${origin}/mcp`,
    }),
  )
).json()) as { access_token: string };
assert.ok(access_token);
const client = new Client({ name: 'community-smoke', version: '1' });
await client.connect(
  new StreamableHTTPClientTransport(new URL(`${origin}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${access_token}` } },
  }),
);
console.log('OAuth OK, MCP tools:', (await client.listTools()).tools.length);
async function call<T = unknown>(name: string, args: Record<string, unknown>): Promise<T> {
  const result = await client.callTool({ name, arguments: args });
  const text = (result.content as { text: string }[])[0]?.text;
  if (result.isError || !text) throw Error(`${name} failed: ${text?.slice(0, 120)}`);
  return JSON.parse(text);
}
const work = await call<Work>('prepare_submission', {
  slug,
  tools: ['Aseprite'],
  title: 'Pixel grid · Local QA',
});
await call('attach_file', {
  id: work.id,
  role: 'preview',
  name: 'example.txt',
  base64: btoa('000XX000\n00XXXX00\n0XX00XX0\nXXXXXXXX'),
});
const { token } = await call<{ token: string }>('create_upload_grant', { id: work.id });
execFileSync(
  process.execPath,
  ['../../packages/cli/src/bin.ts', 'upload', work.id, '--original', '../../README.md'],
  { input: `${token}\n`, env: { AGS_API_BASE: `${origin}/api/v1` } },
);
const draft = await call<Work>('get_submission', { id: work.id });
assert.equal(draft.files.length, 2);
await call('confirm_submission', { id: work.id, revision: draft.revision, confirmed: true });
const guest = (await (await http(`${api}works/${work.id}`)).json()) as Work;
assert.equal(guest.files.length, 1);
const original = draft.files.find((item: { role: string }) => item.role === 'original');
assert.ok(original);
for (const path of [
  `${api}files/${original.id}`,
  `/api/v1/assets/private-community/${original.id}`,
]) {
  const guestRead = await fetch(origin + path);
  assert.equal(guestRead.status, 404);
}
assert.equal((await http(`${api}files/${original.id}`, undefined, creator.cookie)).status, 200);
console.log('CLI + direct upload OK, public preview only');
const owner = await signup();
const other = await signup();
const run = (sql: string) =>
  execFileSync(
    'pnpm',
    ['exec', 'wrangler', 'd1', 'execute', 'aigameskills-db', '--local', '--command', sql],
    { stdio: 'pipe' },
  );
run(
  `UPDATE users SET email_verified=1 WHERE id IN ('${owner.id}','${creator.id}','${other.id}'); UPDATE credit_wallets SET topup_credits=100 WHERE user_id='${owner.id}'`,
);
const id = randomUUID();
await http(
  `${api}requests`,
  { slug, id, title: 'Sprite', description: 'two frames', amount: 100 },
  owner.cookie,
);
await call('claim_request', { id, version: 0, confirmed: true });
const job = await call<Work>('prepare_submission', {
  slug,
  tools: ['Aseprite'],
  title: 'Two frames',
  requestId: id,
});
await call('attach_file', {
  id: job.id,
  role: 'original',
  name: 'sprite.txt',
  base64: btoa('01\n10'),
});
await call('confirm_submission', { id: job.id, revision: 1, confirmed: true });
await http(`${api}requests/${id}/accept`, { version: 2 }, owner.cookie);
const wallet = await viewer(creator.cookie);
assert.equal(wallet.available, 100);
console.log('Cross-channel bounty OK');
// 真实本地 Worker 下，两个认领者和两次验收分别竞争。
const codeId = randomUUID();
const codeInput = {
  id: codeId,
  title: 'Local component',
  description: 'Godot dash',
  amount: 90,
  delivery: 'code',
  slug,
};
await http(`${api}requests`, codeInput, creator.cookie);
const action = `${api}requests/${codeId}`;
const contestants = [owner, other];
const claims = await Promise.allSettled(
  contestants.map((user) => http(`${action}/claim`, { version: 0 }, user.cookie)),
);
assert.equal(claims.filter((r) => r.status === 'fulfilled').length, 1);
const winner = contestants[claims.findIndex((r) => r.status === 'fulfilled')];
assert.ok(winner);
const submission = (await (
  await http(
    `${api}submissions`,
    { slug, requestId: codeId, title: 'Dash', tools: ['Codex'], link: 'https://example.org/dash' },
    winner.cookie,
  )
).json()) as Work;
await http(`${api}submissions/${submission.id}/confirm`, { revision: 0 }, winner.cookie);
const approvals = await Promise.allSettled(
  [1, 2].map(() => http(`${action}/accept`, { version: 2 }, creator.cookie)),
);
assert.equal(approvals.filter((r) => r.status === 'fulfilled').length, 1);
assert.equal((await viewer(winner.cookie)).available, 90);
assert.equal((await viewer(creator.cookie)).available, 10);
console.log('Competing claims, link-only delivery and duplicate acceptance OK');
const reviewId = randomUUID();
const reviewPath = `${api}requests/${reviewId}`;
await http(`${api}requests`, { ...codeInput, id: reviewId, amount: 10 }, winner.cookie);
await call('claim_request', { id: reviewId, version: 0, confirmed: true });
for (const round of [1, 2]) {
  const draft = await call<Work>('prepare_submission', {
    slug,
    requestId: reviewId,
    title: `Revision ${round}`,
    tools: ['Codex'],
    link: 'https://example.org/corgi',
  });
  await call('confirm_submission', { id: draft.id, revision: 0, confirmed: true });
  await http(
    `${reviewPath}/object`,
    { version: round * 2, reason: 'Access denied' },
    winner.cookie,
  );
}
const admin = `/admin/api/community/disputes/${reviewId}`;
const evidence = (await (await http(admin)).json()) as Detail;
assert.equal(evidence.works.length, 2);
const verdicts = await Promise.allSettled(
  ['award', 'refund'].map((action) =>
    http(`${admin}/${action}`, { version: 5, reason: 'Local arbitration' }),
  ),
);
assert.equal(verdicts.filter((r) => r.status === 'fulfilled').length, 1);
const total = await Promise.all(
  [winner, creator].map(async (user) => (await viewer(user.cookie)).available),
);
assert.equal(
  total.reduce((sum, n) => sum + n, 0),
  100,
);
console.log('Two delivery rounds and competing dispute decisions OK');
const grants = (await (await http('/oauth/connections', undefined, creator.cookie)).json()) as [
  { id: string },
];
await http('/oauth/connections', { id: grants[0].id }, creator.cookie);
assert.equal(
  (await fetch(`${origin}/mcp`, { headers: { Authorization: `Bearer ${access_token}` } })).status,
  401,
);
await client.close();
console.log('Revocation OK');
