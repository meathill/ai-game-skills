import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';

export interface CloudflareAccessConfig {
  teamDomain?: string;
  policyAud?: string;
  allowDevAdmin?: boolean;
}

export interface VerifiedAdminIdentity {
  email: string;
  sub: string;
  isDevBypass: boolean;
}

export class AccessAuthError extends Error {
  readonly status: 401 | 403 | 500;

  constructor(message: string, status: 401 | 403 | 500) {
    super(message);
    this.name = 'AccessAuthError';
    this.status = status;
  }
}

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getCachedJwks(teamDomain: string): ReturnType<typeof createRemoteJWKSet> {
  const normalized = teamDomain.replace(/\/+$/, '');
  const existing = jwksCache.get(normalized);
  if (existing) {
    return existing;
  }
  const created = createRemoteJWKSet(new URL(`${normalized}/cdn-cgi/access/certs`));
  jwksCache.set(normalized, created);
  return created;
}

function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) {
    return null;
  }
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name && rest.length > 0) {
      return rest.join('=');
    }
  }
  return null;
}

function isLocalhostRequest(request: Request): boolean {
  try {
    const hostname = new URL(request.url).hostname;
    return hostname === 'localhost' || hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export async function verifyCloudflareAccessRequest(
  request: Request,
  config: CloudflareAccessConfig,
  customJwks?: JWTVerifyGetKey,
): Promise<VerifiedAdminIdentity> {
  if (config.allowDevAdmin && isLocalhostRequest(request)) {
    return {
      email: 'dev-admin@localhost',
      sub: 'dev-local-admin',
      isDevBypass: true,
    };
  }

  if (!config.teamDomain || !config.policyAud) {
    throw new AccessAuthError(
      'Cloudflare Zero Trust Access is not configured (missing CF_ACCESS_TEAM_DOMAIN or CF_ACCESS_POLICY_AUD)',
      500,
    );
  }

  const normalizedDomain = config.teamDomain.replace(/\/+$/, '');
  const assertion =
    request.headers.get('Cf-Access-Jwt-Assertion') ??
    extractCookieValue(request.headers.get('Cookie'), 'CF_Authorization');

  if (!assertion) {
    throw new AccessAuthError('Unauthorized: Missing Cloudflare Access JWT assertion', 401);
  }

  try {
    const keyResolver = customJwks ?? getCachedJwks(normalizedDomain);
    const { payload } = await jwtVerify(assertion, keyResolver, {
      issuer: normalizedDomain,
      audience: config.policyAud,
    });

    const email = typeof payload.email === 'string' ? payload.email : 'service-token@access';
    const sub = typeof payload.sub === 'string' ? payload.sub : email;

    return {
      email,
      sub,
      isDevBypass: false,
    };
  } catch (err) {
    throw new AccessAuthError(
      `Forbidden: Invalid Cloudflare Access token (${err instanceof Error ? err.message : 'verification failed'})`,
      403,
    );
  }
}
