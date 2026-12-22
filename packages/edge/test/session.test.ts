import { createExecutionContext } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createSession, SESSION_TTL_SECONDS } from '../src/auth/session';
import { call, TOKEN } from './helpers';

const ORIGIN = 'https://damascus.test';
const SAME_ORIGIN: Readonly<Record<string, string>> = {
  origin: ORIGIN,
  'sec-fetch-site': 'same-origin',
};
const OTHER_TOKEN = 'another-token-0123456789abcdefghijk';
const DAY_MS = 24 * 60 * 60 * 1000;

/** The name=value pair of a Set-Cookie header, the way a browser sends it back. */
function cookiePair(setCookie: string | null): string {
  return (setCookie ?? '').split(';')[0] ?? '';
}

function signIn(token: string = TOKEN, headers: Readonly<Record<string, string>> = SAME_ORIGIN) {
  return call<{ expiresAt: string }>('POST', '/api/session', { token }, { token: null, headers });
}

function withCookie(cookie: string, headers: Readonly<Record<string, string>> = SAME_ORIGIN) {
  return { token: null, headers: { ...headers, cookie } };
}

async function signedInCookie(): Promise<string> {
  return cookiePair((await signIn()).headers.get('set-cookie'));
}

describe('browser sign-in', () => {
  it('swaps the API token for a session cookie scripts cannot read', async () => {
    const before = Date.now();
    const reply = await signIn();
    expect(reply.status).toBe(200);
    const setCookie = reply.headers.get('set-cookie') ?? '';
    expect(setCookie).toMatch(/^__Host-dx_session=/);
    expect(setCookie).toContain(`Max-Age=${SESSION_TTL_SECONDS}`);
    expect(setCookie).toContain('Path=/');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('SameSite=Strict');
    expect(setCookie).not.toContain(TOKEN);
    expect(JSON.stringify(reply.body)).not.toContain(TOKEN);
    const expiresAt = Date.parse(reply.body.data.expiresAt);
    expect(expiresAt).toBeGreaterThanOrEqual(before + SESSION_TTL_SECONDS * 1000 - 1000);
    expect(expiresAt).toBeLessThanOrEqual(Date.now() + SESSION_TTL_SECONDS * 1000);

    const workspaces = await call(
      'GET',
      '/api/workspaces',
      undefined,
      withCookie(cookiePair(setCookie)),
    );
    expect(workspaces.status).toBe(200);
  });

  it('rejects a wrong token without setting a cookie', async () => {
    const reply = await signIn(OTHER_TOKEN);
    expect(reply.status).toBe(401);
    expect(reply.body.error?.code).toBe('unauthorized');
    expect(reply.headers.get('set-cookie')).toBeNull();
  });

  it('rejects a sign-in that does not come from the app on this Worker', async () => {
    const elsewhere: readonly Readonly<Record<string, string>>[] = [
      { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
      { origin: 'https://evil.example' },
      {},
      { origin: ORIGIN, 'sec-fetch-site': 'same-site' },
    ];
    for (const headers of elsewhere) {
      const reply = await signIn(TOKEN, headers);
      expect(reply.status).toBe(403);
      expect(reply.body.error?.code).toBe('cross_origin');
      expect(reply.headers.get('set-cookie')).toBeNull();
    }
  });

  it('refuses signed-in changes from other origins', async () => {
    const cookie = await signedInCookie();
    const body = { name: 'From elsewhere' };
    const foreign: readonly Readonly<Record<string, string>>[] = [
      { origin: 'https://evil.example' },
      {},
    ];
    for (const headers of foreign) {
      const reply = await call('POST', '/api/workspaces', body, withCookie(cookie, headers));
      expect(reply.status).toBe(403);
      expect(reply.body.error?.code).toBe('cross_origin');
    }
    expect((await call('POST', '/api/workspaces', body, withCookie(cookie))).status).toBe(201);
  });

  it('refuses signed-in reads from other sites but allows a typed address', async () => {
    const cookie = await signedInCookie();
    for (const site of ['cross-site', 'same-site']) {
      const reply = await call(
        'GET',
        '/api/workspaces',
        undefined,
        withCookie(cookie, { 'sec-fetch-site': site }),
      );
      expect(reply.status).toBe(403);
    }
    const typed = await call(
      'GET',
      '/api/workspaces',
      undefined,
      withCookie(cookie, { 'sec-fetch-site': 'none' }),
    );
    expect(typed.status).toBe(200);
  });

  it('rejects a session that is tampered with, expired, unsigned or signed with another token', async () => {
    const valid = await signedInCookie();
    const expired = await createSession(TOKEN, { now: Date.now() - 8 * DAY_MS, isSecure: true });
    const foreign = await createSession(OTHER_TOKEN, { now: Date.now(), isSecure: true });
    const unprefixed = await createSession(TOKEN, { now: Date.now(), isSecure: false });
    const tampered = valid.replace(
      /v1-(\d)/,
      (_, digit: string) => `v1-${(Number(digit) + 1) % 10}`,
    );
    for (const cookie of [
      tampered,
      cookiePair(expired.cookie),
      cookiePair(foreign.cookie),
      '__Host-dx_session=v1-9999999999',
      // A cookie without the __Host- prefix could have been set by another subdomain.
      cookiePair(unprefixed.cookie),
    ]) {
      const reply = await call('GET', '/api/workspaces', undefined, withCookie(cookie));
      expect(reply.status).toBe(401);
      expect(reply.body.error?.code).toBe('unauthorized');
    }
  });

  it('uses only the bearer token when a request sends one', async () => {
    const cookie = await signedInCookie();
    const reply = await call('GET', '/api/workspaces', undefined, {
      token: OTHER_TOKEN,
      headers: { ...SAME_ORIGIN, cookie },
    });
    expect(reply.status).toBe(401);
  });

  it('reports who is signed in', async () => {
    const cookie = await signedInCookie();
    const bySession = await call<{ signedIn: boolean; expiresAt: string | null }>(
      'GET',
      '/api/session',
      undefined,
      withCookie(cookie),
    );
    expect(bySession.status).toBe(200);
    expect(bySession.body.data.signedIn).toBe(true);
    expect(Date.parse(bySession.body.data.expiresAt ?? '')).toBeGreaterThan(Date.now());

    const byToken = await call<{ signedIn: boolean; expiresAt: string | null }>(
      'GET',
      '/api/session',
    );
    expect(byToken.body.data).toEqual({ signedIn: true, expiresAt: null });

    const signedOut = await call('GET', '/api/session', undefined, { token: null });
    expect(signedOut.status).toBe(401);
  });

  it('signs out by clearing the cookie', async () => {
    const reply = await call(
      'DELETE',
      '/api/session',
      undefined,
      withCookie(await signedInCookie()),
    );
    expect(reply.status).toBe(200);
    expect(reply.body.data).toEqual({ signedIn: false });
    const setCookie = reply.headers.get('set-cookie') ?? '';
    expect(setCookie).toMatch(/^__Host-dx_session=;/);
    expect(setCookie).toContain('Max-Age=0');

    const elsewhere = await call('DELETE', '/api/session', undefined, {
      token: null,
      headers: { origin: 'https://evil.example' },
    });
    expect(elsewhere.status).toBe(403);
  });

  it('keeps the cookie off the __Host- prefix and Secure over plain http, for local development', async () => {
    const local = 'http://127.0.0.1:8787';
    const signedIn = await exports.default.fetch(
      new Request(`${local}/api/session`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: local },
        body: JSON.stringify({ token: TOKEN }),
      }),
    );
    expect(signedIn.status).toBe(200);
    const setCookie = signedIn.headers.get('set-cookie') ?? '';
    expect(setCookie).toMatch(/^dx_session=/);
    expect(setCookie).not.toContain('Secure');
    expect(setCookie).toContain('HttpOnly');

    const workspaces = await exports.default.fetch(
      new Request(`${local}/api/workspaces`, { headers: { cookie: cookiePair(setCookie) } }),
    );
    expect(workspaces.status).toBe(200);
  });

  it('marks every API response private and not sniffable', async () => {
    for (const reply of [
      await call('GET', '/api/workspaces'),
      await call('GET', '/api/workspaces', undefined, { token: null }),
    ]) {
      expect(reply.headers.get('cache-control')).toBe('no-store');
      expect(reply.headers.get('x-content-type-options')).toBe('nosniff');
    }
  });

  it('refuses to sign anyone in without a strong enough API_TOKEN secret', async () => {
    const response = await createApp().fetch(
      new Request(`${ORIGIN}/api/session`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...SAME_ORIGIN },
        body: JSON.stringify({ token: 'short' }),
      }),
      { ...env, API_TOKEN: 'short' },
      createExecutionContext(),
    );
    expect(response.status).toBe(503);
  });

  it('rejects a sign-in without a token', async () => {
    const reply = await call('POST', '/api/session', {}, { token: null, headers: SAME_ORIGIN });
    expect(reply.status).toBe(400);
    expect(reply.body.error?.code).toBe('invalid_input');
  });
});
