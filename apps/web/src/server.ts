import handler from '@tanstack/react-start/server-entry';
import { handleAdminSubpathApi } from './server/admin-api.ts';
import { createBetterAuth, getSessionUser } from './server/auth/better-auth.ts';
import { AccessAuthError, verifyCloudflareAccessRequest } from './server/auth/cloudflare-access.ts';
import { createStripeClient, processVerifiedStripeEvent } from './server/billing/stripe-service.ts';
import { ensureDatabaseBootstrapped } from './server/bootstrap.ts';
import { communityApi } from './server/community/api.ts';
import { COMMUNITY_PREFIX } from './server/community/files.ts';
import { scheduledCommunity } from './server/community/notify.ts';
import { oauthRoute } from './server/community/oauth.ts';
import { extractAccessConfig, type WorkerRuntimeBindings } from './server/env-config.ts';
import {
  appendVaryAccept,
  handleLlmsFullTxt,
  handleLlmsTxt,
  handleMarkdownNegotiation,
} from './server/geo-routes.ts';
import {
  handleChatCompletionsProxy,
  handleImageGenerationsProxy,
  handleSkillBundleApi,
  handleSkillsCatalogApi,
  handleSubmitMediaJobProxy,
} from './server/proxy/ai-proxy-handlers.ts';
import { getCanonicalRedirectResponse } from './server/seo-middleware.ts';
import { handleIndexNowKey, handleRobotsTxt, handleSitemapXml } from './server/seo-routes.ts';

// 16x16 nearest-neighbor pixel corgi-knight sprite encoded as a tiny valid 1x1-scaled PNG for dev sandbox preview
const DEV_MOCK_SPRITE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">
  <rect width="16" height="16" fill="#181425"/>
  <rect x="5" y="3" width="6" height="5" fill="#f7a838"/>
  <rect x="4" y="2" width="2" height="2" fill="#d97724"/>
  <rect x="10" y="2" width="2" height="2" fill="#d97724"/>
  <rect x="6" y="5" width="1" height="1" fill="#181425"/>
  <rect x="9" y="5" width="1" height="1" fill="#181425"/>
  <rect x="6" y="6" width="4" height="2" fill="#fff3e0"/>
  <rect x="4" y="8" width="8" height="5" fill="#4b6982"/>
  <rect x="6" y="9" width="4" height="3" fill="#8fd3ff"/>
  <rect x="12" y="5" width="2" height="7" fill="#ffd84d"/>
  <rect x="5" y="13" width="2" height="2" fill="#d97724"/>
  <rect x="9" y="13" width="2" height="2" fill="#d97724"/>
</svg>`;

export default {
  async scheduled(event: ScheduledController, env: WorkerRuntimeBindings) {
    await ensureDatabaseBootstrapped(env.DB);
    await scheduledCommunity(env, event.scheduledTime);
  },
  async fetch(
    request: Request,
    env: WorkerRuntimeBindings,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (request.method === 'OPTIONS' && pathname.startsWith('/api/')) {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        },
      });
    }

    const canonicalRedirect = getCanonicalRedirectResponse(request, env);
    if (canonicalRedirect) {
      return canonicalRedirect;
    }

    if (
      pathname === '/mcp' ||
      pathname === '/authorize' ||
      pathname.startsWith('/oauth/') ||
      pathname.startsWith('/.well-known/oauth-')
    ) {
      await ensureDatabaseBootstrapped(env.DB);
      return oauthRoute(request, env, ctx);
    }

    if (pathname.startsWith('/api/v1/community/')) {
      await ensureDatabaseBootstrapped(env.DB);
      return communityApi(request, env);
    }

    const isSafeRead = request.method === 'GET' || request.method === 'HEAD';

    if (isSafeRead && pathname === '/robots.txt') {
      return handleRobotsTxt(env);
    }

    if (isSafeRead) {
      const indexNowRes = handleIndexNowKey(pathname, env);
      if (indexNowRes) {
        return indexNowRes;
      }
    }

    if (pathname === '/favicon.ico' || pathname === '/favicon.svg') {
      return new Response(DEV_MOCK_SPRITE_SVG, {
        headers: {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'public, max-age=86400',
        },
      });
    }

    await ensureDatabaseBootstrapped(env.DB);

    if (isSafeRead && pathname === '/sitemap.xml') {
      return handleSitemapXml(env);
    }

    if (isSafeRead && pathname === '/llms.txt') {
      return handleLlmsTxt(env);
    }

    if (isSafeRead && pathname === '/llms-full.txt') {
      return handleLlmsFullTxt(env);
    }

    // 1. Edge Zero Trust Access Gate for /admin routes
    if (
      pathname === '/admin' ||
      pathname.startsWith('/admin/') ||
      pathname.startsWith('/api/admin/')
    ) {
      try {
        const verifiedAdmin = await verifyCloudflareAccessRequest(
          request,
          extractAccessConfig(env),
        );
        if (pathname.startsWith('/admin/api/community/'))
          return communityApi(request, env, verifiedAdmin.email);
        if (pathname.startsWith('/admin/api/')) {
          return handleAdminSubpathApi(request, env, verifiedAdmin);
        }
      } catch (err) {
        const status = err instanceof AccessAuthError ? err.status : 403;
        const message = err instanceof Error ? err.message : 'Forbidden';
        return new Response(message, {
          status,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }
    }

    // 2. Better Auth endpoints (/api/auth/*)
    if (pathname.startsWith('/api/auth/')) {
      const auth = createBetterAuth(env, url.origin);
      return auth.handler(request);
    }

    // 3. Stripe Webhook (/api/webhooks/stripe)
    if (pathname === '/api/webhooks/stripe' && request.method === 'POST') {
      const signature = request.headers.get('stripe-signature');
      if (!signature || !env.STRIPE_WEBHOOK_SECRET) {
        return new Response('Missing Stripe signature or webhook secret', { status: 400 });
      }
      try {
        const rawBody = await request.text();
        const stripe = createStripeClient(env);
        const event = await stripe.webhooks.constructEventAsync(
          rawBody,
          signature,
          env.STRIPE_WEBHOOK_SECRET,
        );
        const result = await processVerifiedStripeEvent(env.DB, event);
        return Response.json({ received: true, duplicate: result.duplicate });
      } catch (err) {
        return new Response(
          `Webhook Error: ${err instanceof Error ? err.message : 'invalid signature'}`,
          { status: 400 },
        );
      }
    }

    // 4. Unified AI Proxy & Skill Registry Endpoints (/api/v1/*)
    if (pathname === '/api/v1/chat/completions' && request.method === 'POST') {
      const sessionUser = await getSessionUser(request, env);
      const sessionCaller = sessionUser ? { userId: sessionUser.id, apiKeyId: null } : null;
      return handleChatCompletionsProxy(request, env, ctx, sessionCaller);
    }

    if (pathname === '/api/v1/images/generations' && request.method === 'POST') {
      const sessionUser = await getSessionUser(request, env);
      const sessionCaller = sessionUser ? { userId: sessionUser.id, apiKeyId: null } : null;
      return handleImageGenerationsProxy(request, env, ctx, sessionCaller);
    }

    if (pathname === '/api/v1/jobs' && request.method === 'POST') {
      const sessionUser = await getSessionUser(request, env);
      const sessionCaller = sessionUser ? { userId: sessionUser.id, apiKeyId: null } : null;
      return handleSubmitMediaJobProxy(request, env, sessionCaller);
    }

    if (pathname.startsWith('/api/v1/jobs/') && request.method === 'GET') {
      const jobId = pathname.slice('/api/v1/jobs/'.length);
      const job = await env.DB.prepare(
        'SELECT id, modality, status, output_url, error_message, created_at, updated_at FROM ai_jobs WHERE id = ?',
      )
        .bind(jobId)
        .first();
      if (!job) {
        return Response.json({ error: { message: 'Job not found' } }, { status: 404 });
      }
      return Response.json(job);
    }

    if (pathname === '/api/v1/skills' && request.method === 'GET') {
      return handleSkillsCatalogApi(request, env);
    }

    const bundleMatch = pathname.match(/^\/api\/v1\/skills\/([a-z0-9-]+)\/bundle$/);
    if (bundleMatch?.[1] && request.method === 'GET') {
      return handleSkillBundleApi(request, env, bundleMatch[1], ctx);
    }

    if (pathname.startsWith('/api/v1/assets/') && request.method === 'GET') {
      const assetKey = pathname.slice('/api/v1/assets/'.length);
      if (assetKey.startsWith(COMMUNITY_PREFIX)) return new Response('Not found', { status: 404 });
      if (assetKey === 'mock-sprite-preview') {
        return new Response(DEV_MOCK_SPRITE_SVG, {
          headers: {
            'Content-Type': 'image/svg+xml',
            'Cache-Control': 'public, max-age=3600',
          },
        });
      }
      if (!env.BUCKET) {
        return new Response('R2 Bucket not bound', { status: 404 });
      }
      const object = await env.BUCKET.get(assetKey);
      if (!object) {
        return new Response('Asset not found', { status: 404 });
      }
      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set('etag', object.httpEtag);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(object.body, { headers });
    }

    // 5. Markdown Content Negotiation & TanStack Start SSR
    const markdownRes = await handleMarkdownNegotiation(request, env);
    if (markdownRes) {
      return markdownRes;
    }

    const ssrRes = await handler.fetch(request);
    return isSafeRead ? appendVaryAccept(ssrRes) : ssrRes;
  },
};
