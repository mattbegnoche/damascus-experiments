import type { Manifest } from '@damascus/core';
import type { ManifestClient } from '@damascus/core/server';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createProxy } from '../src/handler';
import { damascusProxy } from '../src/proxy';
import { parseState, STATE_HEADER } from '../src/state';
import { ENDPOINT, manifest, SAFARI, SITE, VID } from './helpers';

const NEW_VISITOR_COOKIE =
  /^dx_vid=([A-Za-z0-9_-]{16,64}); Path=\/; Max-Age=31536000; SameSite=Lax; Secure$/;

function request(path: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`https://example.com${path}`, {
    headers: { 'user-agent': SAFARI, ...headers },
  });
}

/** A request to `next dev` or `next start` on this machine, with no geo header. */
function localRequest(): NextRequest {
  return new NextRequest('http://localhost:3000/', { headers: { 'user-agent': SAFARI } });
}

const euManifest = (): Manifest =>
  manifest({ settings: { consent: 'eu', gpc: false, excludeBots: true } });

function clientFor(source: Manifest | Error): ManifestClient {
  return {
    get: () => (source instanceof Error ? Promise.reject(source) : Promise.resolve(source)),
  };
}

/** The request headers Next.js hands the app after this proxy response. */
function forwarded(response: Response): Headers {
  const names = response.headers.get('x-middleware-override-headers')?.split(',') ?? [];
  return new Headers(
    names.map((name) => [name, response.headers.get(`x-middleware-request-${name}`) ?? '']),
  );
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('createProxy', () => {
  it('picks a new visitor a variant, hands it to the page and sets the cookie', async () => {
    const proxy = createProxy(() => clientFor(manifest()));
    const response = await proxy(request('/'));
    expect(response.headers.get('x-middleware-next')).toBe('1');

    const vid = NEW_VISITOR_COOKIE.exec(response.headers.get('set-cookie') ?? '')?.[1];
    expect(vid).toBeDefined();
    const headers = forwarded(response);
    expect(headers.get('cookie')).toBe(`dx_vid=${vid}`);
    expect(headers.get('user-agent')).toBe(SAFARI);

    const hero = parseState(headers.get(STATE_HEADER))?.['homepage-hero'];
    expect(hero).toMatchObject({ period: 1, counted: true, forced: false });
    expect(['a', 'b']).toContain(hero?.variant);
    expect(response.headers.get('x-dx-variants')).toBe(`homepage-hero=${hero?.variant}`);
    expect(response.headers.get('server-timing')).toBe(`dx;desc="homepage-hero=${hero?.variant}"`);
    expect(response.headers.get('cache-control')).toBe('private, no-cache');
  });

  it('keeps a returning visitor on the same variant and leaves other cookies alone', async () => {
    const proxy = createProxy(() => clientFor(manifest()));
    const cookie = `theme=dark; dx_vid=${VID}; consent_banner=seen`;
    const [first, second] = await Promise.all([
      proxy(request('/', { cookie })),
      proxy(request('/', { cookie })),
    ]);
    const firstState = parseState(forwarded(first).get(STATE_HEADER));
    expect(firstState).toEqual(parseState(forwarded(second).get(STATE_HEADER)));
    expect(first.headers.get('set-cookie')).toContain(`dx_vid=${VID};`);
    expect(forwarded(first).get('cookie')).toBe(`theme=dark; consent_banner=seen; dx_vid=${VID}`);
  });

  it('always replaces a state header sent by the visitor', async () => {
    const forged = JSON.stringify({
      assignments: { 'homepage-hero': { variant: 'b', period: 1, counted: true, forced: true } },
    });
    const proxy = createProxy(() => clientFor(manifest()));
    const response = await proxy(request('/about', { [STATE_HEADER]: forged }));
    expect(parseState(forwarded(response).get(STATE_HEADER))).toEqual({});
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('x-dx-variants')).toBeNull();
  });

  it('shows control and removes the visitor ID when consent is required', async () => {
    const proxy = createProxy(() =>
      clientFor(manifest({ settings: { consent: 'eu', gpc: false, excludeBots: true } })),
    );
    const response = await proxy(
      request('/', { cookie: `dx_vid=${VID}; theme=dark`, 'x-vercel-ip-country': 'DE' }),
    );
    expect(response.headers.get('set-cookie')).toMatch(/^dx_vid=; Path=\/; Max-Age=0;/);
    expect(forwarded(response).get('cookie')).toBe('theme=dark');
    expect(parseState(forwarded(response).get(STATE_HEADER))).toEqual({
      'homepage-hero': { variant: 'a', period: 1, counted: false, forced: false },
    });
  });

  it('asks for consent when the host sends no country, even on localhost', async () => {
    const proxy = createProxy(() => clientFor(euManifest()));
    const response = await proxy(localRequest());
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(parseState(forwarded(response).get(STATE_HEADER))).toEqual({
      'homepage-hero': { variant: 'a', period: 1, counted: false, forced: false },
    });
  });

  it('runs tests without a country under next dev', async () => {
    const proxy = createProxy(() => clientFor(euManifest()), { isDev: true });
    const response = await proxy(localRequest());
    expect(response.headers.get('set-cookie')).toMatch(/^dx_vid=[\w-]+; Path=\/;/);
    expect(parseState(forwarded(response).get(STATE_HEADER))?.['homepage-hero']).toMatchObject({
      counted: true,
    });
  });

  it('drops the cookie header when the visitor ID was the only cookie', async () => {
    const proxy = createProxy(() =>
      clientFor(manifest({ settings: { consent: 'all', gpc: false, excludeBots: true } })),
    );
    const response = await proxy(request('/', { cookie: `dx_vid=${VID}` }));
    expect(forwarded(response).has('cookie')).toBe(false);
  });

  it('gives bots control and no cookie', async () => {
    const proxy = createProxy(() => clientFor(manifest()));
    const response = await proxy(
      request('/', { 'user-agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)' }),
    );
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(parseState(forwarded(response).get(STATE_HEADER))?.['homepage-hero']).toMatchObject({
      variant: 'a',
      counted: false,
    });
  });

  it('serves the page without tests when picking variants fails', async () => {
    const proxy = createProxy(() => clientFor(new Error('boom')));
    const response = await proxy(request('/', { [STATE_HEADER]: '{"assignments":{}}' }));
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(forwarded(response).has(STATE_HEADER)).toBe(false);
    expect(forwarded(response).get('user-agent')).toBe(SAFARI);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('rendering without tests'),
      expect.any(Error),
    );
  });
});

describe('damascusProxy', () => {
  it('loads the manifest from the Worker and reuses it', async () => {
    const fetch = vi.fn(async () => Response.json(manifest()));
    vi.stubGlobal('fetch', fetch);
    const proxy = damascusProxy({ site: SITE, endpoint: ENDPOINT });
    await proxy(request('/'));
    const response = await proxy(request('/'));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(`${ENDPOINT}/config/${SITE}`, expect.anything());
    expect(response.headers.get('x-dx-variants')).toMatch(/^homepage-hero=[ab]$/);
  });

  it.each([
    ['development', true],
    ['production', false],
  ])('counts visitors without a country only when NODE_ENV is %s', async (env, isCounted) => {
    vi.stubEnv('NODE_ENV', env);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(euManifest())),
    );
    const response = await damascusProxy({ site: SITE, endpoint: ENDPOINT })(localRequest());
    expect(parseState(forwarded(response).get(STATE_HEADER))?.['homepage-hero']).toMatchObject({
      counted: isCounted,
    });
  });

  it('serves pages without tests when its options are wrong', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const proxy = damascusProxy({ site: 'harborandpine.com', endpoint: ENDPOINT });
    const response = await proxy(request('/', { [STATE_HEADER]: '{"assignments":{}}' }));
    expect(fetch).not.toHaveBeenCalled();
    expect(forwarded(response).has(STATE_HEADER)).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('DAMASCUS_SITE_KEY'), '');
  });
});
