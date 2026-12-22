import { pickVariant, VID_PATTERN } from '@damascus/core';
import type { ManifestClient } from '@damascus/core/server';
import type { APIContext, MiddlewareNext } from 'astro';
import { describe, expect, it, vi } from 'vitest';
import { createMiddleware } from '../src/handler';
import { HERO_VARIANTS, manifest, SAFARI, VID } from './helpers';

interface ContextOptions {
  readonly headers?: Record<string, string>;
  readonly locals?: Record<string, unknown>;
  readonly isPrerendered?: boolean;
}

function context(url: string, options: ContextOptions = {}): APIContext {
  return {
    url: new URL(url),
    request: new Request(url, { headers: { 'user-agent': SAFARI, ...options.headers } }),
    locals: { ...options.locals },
    isPrerendered: options.isPrerendered ?? false,
  } as unknown as APIContext;
}

const client = (value = manifest()): ManifestClient => ({ get: vi.fn(async () => value) });
const euClient = (): ManifestClient =>
  client(manifest({ settings: { consent: 'eu', gpc: true, excludeBots: true } }));
const page =
  (headers: Record<string, string> = {}): MiddlewareNext =>
  async () =>
    new Response('<html>page</html>', { status: 200, statusText: 'OK', headers });

describe('Damascus middleware', () => {
  it('leaves prerendered pages alone', async () => {
    const source = client();
    const original = new Response('static');
    const response = await createMiddleware(() => source)(
      context('https://example.com/', { isPrerendered: true }),
      async () => original,
    );
    expect(response).toBe(original);
    expect(source.get).not.toHaveBeenCalled();
  });

  it('picks variants, sets the visitor cookie and test headers, and drops shared caching', async () => {
    const ctx = context('https://example.com/');
    const response = (await createMiddleware(() => client())(
      ctx,
      page({
        'cdn-cache-control': 'public, max-age=31536000',
        'netlify-cdn-cache-control': 'public',
        'x-site': 'kept',
      }),
    )) as Response;
    const assignment = ctx.locals.damascus?.assignments['homepage-hero'];
    expect(assignment).toMatchObject({ period: 1, counted: true, forced: false });
    expect(ctx.locals.damascus?.vid).toMatch(VID_PATTERN);
    expect(response.headers.get('x-dx-variants')).toBe(`homepage-hero=${assignment?.variant}`);
    expect(response.headers.get('cache-control')).toBe('private, no-cache');
    expect(response.headers.get('set-cookie')).toMatch(
      /^dx_vid=[\w-]+; Path=\/; Max-Age=31536000; SameSite=Lax; Secure$/,
    );
    expect(response.headers.get('cdn-cache-control')).toBeNull();
    expect(response.headers.get('netlify-cdn-cache-control')).toBeNull();
    expect(response.headers.get('x-site')).toBe('kept');
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('<html>page</html>');
  });

  it("keeps a returning visitor's ID and variant", async () => {
    const ctx = context('http://localhost:4321/', { headers: { cookie: `dx_vid=${VID}` } });
    const response = (await createMiddleware(() => client())(ctx, page())) as Response;
    const expected = pickVariant(
      { key: 'homepage-hero', traffic: 100, variants: HERO_VARIANTS },
      VID,
    );
    expect(ctx.locals.damascus).toEqual({
      assignments: {
        'homepage-hero': { variant: expected, period: 1, counted: true, forced: false },
      },
      vid: VID,
    });
    expect(response.headers.get('set-cookie')).toBe(
      `dx_vid=${VID}; Path=/; Max-Age=31536000; SameSite=Lax`,
    );
  });

  it('returns pages without tests untouched', async () => {
    const ctx = context('https://example.com/about');
    const original = new Response('about', { headers: { 'cdn-cache-control': 'public' } });
    const response = await createMiddleware(() => client())(ctx, async () => original);
    expect(response).toBe(original);
    expect(ctx.locals.damascus).toEqual({ assignments: {}, vid: null });
  });

  it("asks for consent where Netlify's geo says it's needed", async () => {
    const eu = euClient();
    const netlify = {
      context: {
        geo: { country: { code: 'DE' }, subdivision: { code: 'BE' }, timezone: 'Europe/Berlin' },
      },
    };
    const ctx = context('https://example.com/', {
      headers: { cookie: `dx_vid=${VID}` },
      locals: { netlify },
    });
    const response = (await createMiddleware(() => eu)(ctx, page())) as Response;
    expect(ctx.locals.damascus).toEqual({
      assignments: { 'homepage-hero': { variant: 'a', period: 1, counted: false, forced: false } },
      vid: null,
    });
    expect(response.headers.get('set-cookie')).toBe(
      'dx_vid=; Path=/; Max-Age=0; SameSite=Lax; Secure',
    );
    expect(response.headers.get('x-dx-variants')).toBe('homepage-hero=a');
  });

  it('asks for consent when the host sends no country, even on localhost', async () => {
    const eu = euClient();
    const ctx = context('http://localhost:4321/');
    const response = (await createMiddleware(() => eu)(ctx, page())) as Response;
    expect(ctx.locals.damascus).toEqual({
      assignments: { 'homepage-hero': { variant: 'a', period: 1, counted: false, forced: false } },
      vid: null,
    });
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('runs tests without a country under astro dev', async () => {
    const eu = euClient();
    const ctx = context('http://localhost:4321/');
    const response = (await createMiddleware(() => eu, { isDev: true })(ctx, page())) as Response;
    expect(ctx.locals.damascus?.assignments['homepage-hero']).toMatchObject({ counted: true });
    expect(response.headers.get('set-cookie')).toMatch(/^dx_vid=[\w-]+; Path=\/;/);
  });

  it('shows bots control without a cookie', async () => {
    const ctx = context('https://example.com/', {
      headers: { 'user-agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)' },
    });
    const response = (await createMiddleware(() => client())(ctx, page())) as Response;
    expect(ctx.locals.damascus?.assignments['homepage-hero']).toMatchObject({
      variant: 'a',
      counted: false,
    });
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('renders without tests when picking variants fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const ctx = context('https://example.com/');
    const original = new Response('page');
    const response = await createMiddleware(() => {
      throw new Error('bad config');
    })(ctx, async () => original);
    expect(response).toBe(original);
    expect(ctx.locals.damascus).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      '[damascus] could not pick variants; rendering without tests',
      expect.any(Error),
    );
    warn.mockRestore();
  });
});
