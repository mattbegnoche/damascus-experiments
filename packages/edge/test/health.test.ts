import { describe, expect, it } from 'vitest';
import { VERSION } from '../src/version';
import { call } from './helpers';

describe('GET /health', () => {
  it('reports the version without a token', async () => {
    const reply = await call<{ version: string }>('GET', '/health', undefined, { token: null });
    expect(reply.status).toBe(200);
    expect(reply.body).toEqual({ ok: true, data: { version: VERSION } });
  });

  it('answers unknown routes with a 404 envelope', async () => {
    const reply = await call('GET', '/nope', undefined, { token: null });
    expect(reply.status).toBe(404);
    expect(reply.body.error?.code).toBe('not_found');
  });
});
