import { describe, expect, it } from 'vitest';
import { getCanonicalRedirectResponse } from '../src/server/seo-middleware.ts';

describe('canonical domain, HTTPS, and trailing-slash redirects (#2)', () => {
  const env = { SITE_URL: 'https://aigameskills.com' };

  it('redirects www HTTPS requests to apex with 301', () => {
    const res = getCanonicalRedirectResponse(
      new Request('https://www.aigameskills.com/skills/nb3-pixel-scene-craft'),
      env,
    );
    expect(res?.status).toBe(301);
    expect(res?.headers.get('Location')).toBe(
      'https://aigameskills.com/skills/nb3-pixel-scene-craft',
    );
  });

  it('redirects http apex and http www requests in a single 301 hop while preserving query string', () => {
    const httpApex = getCanonicalRedirectResponse(new Request('http://aigameskills.com/zh'), env);
    expect(httpApex?.status).toBe(301);
    expect(httpApex?.headers.get('Location')).toBe('https://aigameskills.com/zh');

    const httpWww = getCanonicalRedirectResponse(new Request('http://www.aigameskills.com/'), env);
    expect(httpWww?.status).toBe(301);
    expect(httpWww?.headers.get('Location')).toBe('https://aigameskills.com/');

    const combined = getCanonicalRedirectResponse(
      new Request('http://www.aigameskills.com/zh/?q=pixel&category=visuals'),
      env,
    );
    expect(combined?.status).toBe(301);
    expect(combined?.headers.get('Location')).toBe(
      'https://aigameskills.com/zh?q=pixel&category=visuals',
    );
  });

  it('trims trailing slashes with permanent 301 on canonical and localhost GET/HEAD routes', () => {
    const prodSlash = getCanonicalRedirectResponse(
      new Request('https://aigameskills.com/zh/'),
      env,
    );
    expect(prodSlash?.status).toBe(301);
    expect(prodSlash?.headers.get('Location')).toBe('https://aigameskills.com/zh');

    const localSlash = getCanonicalRedirectResponse(new Request('http://localhost:3000/zh/'), env);
    expect(localSlash?.status).toBe(301);
    expect(localSlash?.headers.get('Location')).toBe('http://localhost:3000/zh');
  });

  it('uses 308 for non-GET/HEAD host or protocol redirects to preserve method', () => {
    const postWww = getCanonicalRedirectResponse(
      new Request('http://www.aigameskills.com/api/v1/chat/completions', { method: 'POST' }),
      env,
    );
    expect(postWww?.status).toBe(308);
    expect(postWww?.headers.get('Location')).toBe(
      'https://aigameskills.com/api/v1/chat/completions',
    );
  });

  it('skips redirects for canonical URLs, localhost without trailing slash, OPTIONS, and excluded API prefixes', () => {
    expect(
      getCanonicalRedirectResponse(new Request('https://aigameskills.com/skills'), env),
    ).toBeNull();
    expect(
      getCanonicalRedirectResponse(new Request('http://localhost:3000/skills'), env),
    ).toBeNull();
    expect(getCanonicalRedirectResponse(new Request('http://127.0.0.1:8787/zh'), env)).toBeNull();
    expect(
      getCanonicalRedirectResponse(
        new Request('http://www.aigameskills.com/api/v1/skills', { method: 'OPTIONS' }),
        env,
      ),
    ).toBeNull();
    expect(
      getCanonicalRedirectResponse(new Request('https://aigameskills.com/api/v1/skills/'), env),
    ).toBeNull();
  });
});
