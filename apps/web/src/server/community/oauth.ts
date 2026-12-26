import { type OAuthHelpers, OAuthProvider } from '@cloudflare/workers-oauth-provider';
import { z } from 'zod';
import { getSessionUser } from '../auth/better-auth.ts';
import type { WorkerRuntimeBindings } from '../env-config.ts';
import { handleMcp } from './mcp.ts';

type OAuthEnv = WorkerRuntimeBindings & { OAUTH_PROVIDER: OAuthHelpers };
function escapeHtml(v: string) {
  return v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
const scope = 'community:creator';
async function authorize(req: Request, env: OAuthEnv) {
  const oauth = env.OAUTH_PROVIDER;
  const user = await getSessionUser(req, env);
  const url = new URL(req.url);
  if (!user)
    return new Response(
      '<meta charset="utf-8"><p>Sign in, then return here and reload. 请先登录后刷新此页。</p><a target="_blank" rel="noopener" href="/dashboard">登录 · Sign in</a>',
      { status: 401, headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' } },
    );
  if (req.method === 'POST' && req.headers.get('origin') !== url.origin)
    return new Response('Forbidden', { status: 403 });
  if (url.pathname === '/oauth/connections') {
    if (req.method === 'GET') {
      const { items } = await oauth.listUserGrants(user.id);
      return Response.json(
        items.map((g) => ({ id: g.id, client: g.clientId, name: g.metadata?.name })),
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    if (req.method === 'POST') {
      const { id } = z.object({ id: z.string() }).parse(await req.json());
      await oauth.revokeGrant(id, user.id);
      return Response.json({ ok: true });
    }
  }
  if (url.pathname !== '/authorize') return new Response('Not found', { status: 404 });
  if (req.method === 'GET') {
    const input = await oauth.parseAuthRequest(req);
    if (input.codeChallengeMethod !== 'S256' || !input.codeChallenge)
      return new Response('PKCE S256 required', { status: 400 });
    const details = await oauth.describeConsent(input);
    const { headers, handle } = await oauth.beginConsent(input);
    headers.set('Content-Type', 'text/html;charset=UTF-8');
    headers.set('Cache-Control', 'no-store');
    return new Response(
      `<!doctype html><meta name="viewport" content="width=device-width"><title>AI Game Skills · MCP</title>
 <main><h1>AI Game Skills · 授权创作 / Authorize creator access</h1>
 <p>${escapeHtml(user.email)} → <strong>${escapeHtml(details.clientName)}</strong> (unverified name / 名称未经验证)</p>
 <p>Redirect / 返回至 <b>${escapeHtml(details.redirectHost)}</b> · ${escapeHtml(details.redirectUri)}</p>
 ${details.redirectIsLoopback ? '<p>Local app / 本地程序，仅在你发起连接时允许。</p>' : ''}
 <p>community:creator · 读取本人任务与交付、认领悬赏、上传和发布作品、补交或拒绝补交（会退款）。</p>
 <p>Read tasks and deliveries, claim, upload, publish and deliver, revise or decline revisions (refunds requester).</p>
 <form method="post"><input type="hidden" name="handle" value="${escapeHtml(handle)}"><button name="decision" value="approve">允许 Allow</button> <button name="decision" value="deny">拒绝 Deny</button></form></main>`,
      { headers },
    );
  }
  const form = await req.formData();
  const handle = String(form.get('handle'));
  if (form.get('decision') !== 'approve') {
    const denied = await oauth.denyConsent(req, handle);
    denied.headers.set('location', denied.redirectTo);
    return new Response(null, { status: 302, headers: denied.headers });
  }
  const approved = await oauth.approveConsent(req, handle, { scope: [scope] });
  const details = await oauth.describeConsent(approved.request);
  const { redirectTo } = await oauth.completeAuthorization({
    request: approved.request,
    userId: user.id,
    scope: [scope],
    metadata: { name: details.clientName },
    props: { userId: user.id },
  });
  approved.headers.set('Location', redirectTo);
  return new Response(null, { status: 302, headers: approved.headers });
}
export function oauthRoute(req: Request, env: WorkerRuntimeBindings, ctx: ExecutionContext) {
  const origin = new URL(req.url).origin;
  const provider = new OAuthProvider<WorkerRuntimeBindings>({
    apiRoute: '/mcp',
    authorizeEndpoint: '/authorize',
    tokenEndpoint: '/oauth/token',
    clientRegistrationEndpoint: '/oauth/register',
    scopesSupported: [scope],
    requiredScopes: [scope],
    resourceMetadata: { resource: `${origin}/mcp`, authorization_servers: [origin] },
    apiHandler: {
      fetch(request, env, ctx) {
        const { userId } = z.object({ userId: z.string() }).parse(ctx.props);
        return handleMcp(request, env, userId);
      },
    },
    defaultHandler: {
      async fetch(req, env) {
        try {
          return await authorize(req, env as OAuthEnv);
        } catch {
          return new Response('Invalid or expired authorization request', { status: 400 });
        }
      },
    },
  });
  return provider.fetch(req, env, ctx);
}
