import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ApiError, apiRequest } from '../src/api/client';

function stubFetch(answer: Response | Error) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => {
    if (answer instanceof Error) {
      throw answer;
    }
    return answer;
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe('apiRequest', () => {
  it('calls the API on the same origin and returns the checked data', async () => {
    const fetchMock = stubFetch(json(200, { ok: true, data: { name: 'Portfolio', extra: 1 } }));
    const data = await apiRequest('/workspaces/ws_1', z.object({ name: z.string() }));
    expect(data).toEqual({ name: 'Portfolio' });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/workspaces/ws_1');
    expect(init?.method).toBe('GET');
    expect(init?.credentials).toBe('same-origin');
    expect(new Headers(init?.headers).get('accept')).toBe('application/json');
  });

  it('sends a JSON body', async () => {
    const fetchMock = stubFetch(json(200, { ok: true, data: { expiresAt: 'soon' } }));
    await apiRequest('/session', z.object({ expiresAt: z.string() }), {
      method: 'POST',
      body: { token: 'secret' },
    });
    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe('{"token":"secret"}');
    expect(new Headers(init?.headers).get('content-type')).toBe('application/json');
  });

  it("turns the Worker's error answer into an ApiError", async () => {
    stubFetch(json(401, { ok: false, error: { code: 'unauthorized', message: 'Sign in first' } }));
    const error = await failure(apiRequest('/workspaces', z.unknown()));
    expect(error.status).toBe(401);
    expect(error.code).toBe('unauthorized');
    expect(error.message).toBe('Sign in first');
    expect(error.isUnauthorized).toBe(true);
  });

  it('reports an answer that is not from the API', async () => {
    stubFetch(new Response('<html>Bad gateway</html>', { status: 502 }));
    const error = await failure(apiRequest('/workspaces', z.unknown()));
    expect(error.status).toBe(502);
    expect(error.code).toBe('http_error');
    expect(error.isUnauthorized).toBe(false);
  });

  it('reports a network failure', async () => {
    stubFetch(new TypeError('Failed to fetch'));
    const error = await failure(apiRequest('/workspaces', z.unknown()));
    expect(error.status).toBe(0);
    expect(error.code).toBe('network');
    expect(error.message).toMatch(/couldn.t reach your worker/i);
  });

  it('rejects data in a shape the app does not expect', async () => {
    stubFetch(json(200, { ok: true, data: { name: 5 } }));
    const error = await failure(apiRequest('/workspaces/ws_1', z.object({ name: z.string() })));
    expect(error.code).toBe('unexpected_response');
  });
});
