import { createExecutionContext } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { API_LIMIT, call, floodUntilLimited } from './helpers';

describe('API authentication', () => {
  it('rejects a missing or wrong token', async () => {
    expect((await call('GET', '/api/workspaces', undefined, { token: null })).status).toBe(401);
    const wrong = await call('GET', '/api/workspaces', undefined, {
      token: 'not-the-token-0123456789abcdefghij',
    });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error?.code).toBe('unauthorized');
  });

  it('accepts the right token', async () => {
    expect((await call('GET', '/api/workspaces')).status).toBe(200);
  });

  it('refuses to run without a strong enough API_TOKEN secret', async () => {
    const app = createApp();
    for (const token of [undefined, 'short']) {
      const response = await app.fetch(
        new Request('https://damascus.test/api/workspaces', {
          headers: { authorization: 'Bearer short' },
        }),
        { ...env, API_TOKEN: token as string },
        createExecutionContext(),
      );
      expect(response.status).toBe(503);
      expect(((await response.json()) as { error: { code: string } }).error.code).toBe(
        'not_configured',
      );
    }
  });

  it('rate-limits a client that keeps calling', async () => {
    const flood = await floodUntilLimited(
      () =>
        call('GET', '/api/workspaces', undefined, {
          token: null,
          headers: { 'cf-connecting-ip': '192.0.2.77' },
        }),
      2 * API_LIMIT + 10,
    );
    expect(flood.limited?.body.error?.code).toBe('rate_limited');
    expect(flood.allowed).toBeGreaterThanOrEqual(API_LIMIT);
  });

  it('limits API request bodies', async () => {
    const reply = await call('POST', '/api/workspaces', { name: 'x'.repeat(70 * 1024) });
    expect(reply.status).toBe(413);
  });
});
