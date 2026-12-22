import { vi } from 'vitest';
import { EXPERIMENTS, EXPIRES_AT, OTHER_SITE, RUNNING, SITE } from './fixtures';
import { goalResult, results } from './results';

export interface StubAnswer {
  readonly status?: number;
  readonly data?: unknown;
  readonly error?: { readonly code: string; readonly message: string };
}

export interface StubRequest {
  readonly body: unknown;
}

export type StubRoute = StubAnswer | ((request: StubRequest) => StubAnswer);
export type StubRoutes = Readonly<Record<string, StubRoute>>;

export const UNAUTHORIZED: StubAnswer = {
  status: 401,
  error: { code: 'unauthorized', message: 'Sign in to the web app' },
};

export const SIGNED_IN: StubRoutes = {
  'GET /api/session': { data: { signedIn: true, expiresAt: EXPIRES_AT } },
  'GET /api/sites': { data: [SITE, OTHER_SITE] },
  [`GET /api/sites/${SITE.id}/experiments`]: { data: EXPERIMENTS },
  [`GET /api/sites/${OTHER_SITE.id}/experiments`]: { data: [] },
  [`GET /api/experiments/${RUNNING.id}/results`]: {
    data: results(RUNNING.id, [
      goalResult({ key: 'view-all-works', name: 'View All Click', isPrimary: true }),
    ]),
  },
};

export const SIGNED_OUT: StubRoutes = { 'GET /api/session': UNAUTHORIZED };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function respond(answer: StubAnswer | undefined, key: string): Response {
  if (!answer) {
    return json(404, { ok: false, error: { code: 'not_found', message: `No stub for ${key}` } });
  }
  const status = answer.status ?? 200;
  return status < 400
    ? json(status, { ok: true, data: answer.data })
    : json(status, {
        ok: false,
        error: answer.error ?? { code: 'error', message: 'A stubbed failure' },
      });
}

/** Answers the app's calls to /api from a table keyed by "METHOD /api/path". */
export function stubApi(routes: StubRoutes) {
  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${input}`;
    const route = routes[key];
    const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    return respond(typeof route === 'function' ? route({ body }) : route, key);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** The bodies the app sent with each call to one route. */
export function sentBodies(fetchMock: ReturnType<typeof stubApi>, key: string): unknown[] {
  return fetchMock.mock.calls
    .filter(([input, init]) => `${init?.method ?? 'GET'} ${input}` === key)
    .map(([, init]) => (typeof init?.body === 'string' ? JSON.parse(init.body) : undefined));
}
