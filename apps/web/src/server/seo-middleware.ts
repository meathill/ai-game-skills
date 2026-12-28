import type { WorkerRuntimeBindings } from './env-config.ts';

const DEFAULT_SITE_URL = 'https://aigameskills.com';
const TRAILING_SLASH_EXCLUDED_PREFIXES = ['/api/', '/admin/api/', '/oauth/'];

export function getCanonicalSiteOrigin(env: Pick<WorkerRuntimeBindings, 'SITE_URL'>): string {
  const raw = env.SITE_URL?.trim() || DEFAULT_SITE_URL;
  try {
    return new URL(raw).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function getCanonicalRedirectResponse(
  request: Request,
  env: Pick<WorkerRuntimeBindings, 'SITE_URL'>,
): Response | null {
  if (request.method === 'OPTIONS') {
    return null;
  }

  const url = new URL(request.url);
  const canonicalUrl = new URL(getCanonicalSiteOrigin(env));
  const canonicalHost = canonicalUrl.hostname;
  const wwwHost = canonicalHost.startsWith('www.') ? canonicalHost : `www.${canonicalHost}`;
  const isCanonicalDomainFamily = url.hostname === canonicalHost || url.hostname === wwwHost;

  const needsHostOrProtocolRedirect =
    isCanonicalDomainFamily && (url.hostname === wwwHost || url.protocol !== canonicalUrl.protocol);

  const isSafeMethod = request.method === 'GET' || request.method === 'HEAD';
  const isExcludedTrailingSlash = TRAILING_SLASH_EXCLUDED_PREFIXES.some((prefix) =>
    url.pathname.startsWith(prefix),
  );
  const needsTrailingSlashTrim =
    isSafeMethod &&
    !isExcludedTrailingSlash &&
    url.pathname.length > 1 &&
    url.pathname.endsWith('/');

  if (!needsHostOrProtocolRedirect && !needsTrailingSlashTrim) {
    return null;
  }

  const targetOrigin = needsHostOrProtocolRedirect ? canonicalUrl.origin : url.origin;
  const targetPath = needsTrailingSlashTrim
    ? url.pathname.replace(/\/+$/, '') || '/'
    : url.pathname;
  const location = `${targetOrigin}${targetPath}${url.search}`;
  const status = isSafeMethod ? 301 : 308;

  return new Response(null, {
    status,
    headers: {
      Location: location,
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
