import { exports } from 'cloudflare:workers';
import type { EventBatch } from '@damascus/core';

export const TOKEN = 'test-token-0123456789abcdefghijklmnop';
export const SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
export const VID = 'Vb3kq9ZrT2xLmN8pQwE4sA';

/** The per-minute limits in wrangler.jsonc. */
export const API_LIMIT = 120;
export const PUBLIC_LIMIT = 300;

/** Each test file gets its own client address, so rate limits don't spill between files. */
const CLIENT_IP = `198.51.100.${1 + Math.floor(Math.random() * 250)}`;

export interface Envelope<T> {
  readonly ok: boolean;
  readonly data: T;
  readonly meta?: { readonly count: number };
  readonly error?: {
    readonly code: string;
    readonly message: string;
    readonly issues?: ReadonlyArray<{ readonly path: string; readonly message: string }>;
  };
}

export interface Reply<T> {
  readonly status: number;
  readonly body: Envelope<T>;
  readonly headers: Headers;
}

interface CallOptions {
  readonly token?: string | null;
  readonly headers?: Readonly<Record<string, string>>;
}

export async function call<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  options: CallOptions = {},
): Promise<Reply<T>> {
  const headers = new Headers({ 'cf-connecting-ip': CLIENT_IP, ...options.headers });
  const token = options.token === undefined ? TOKEN : options.token;
  if (token !== null) {
    headers.set('authorization', `Bearer ${token}`);
  }
  if (body !== undefined) {
    headers.set('content-type', 'application/json');
  }
  const response = await exports.default.fetch(
    new Request(`https://damascus.test${path}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }),
  );
  const text = await response.text();
  return {
    status: response.status,
    body: (text ? JSON.parse(text) : null) as Envelope<T>,
    headers: response.headers,
  };
}

export async function sendEvents(
  batch: EventBatch | string,
  headers: Readonly<Record<string, string>> = {},
): Promise<Response> {
  return exports.default.fetch(
    new Request('https://damascus.test/e', {
      method: 'POST',
      headers: {
        'content-type': 'text/plain;charset=UTF-8',
        origin: 'https://example.com',
        'user-agent': SAFARI,
        'cf-connecting-ip': CLIENT_IP,
        ...headers,
      },
      body: typeof batch === 'string' ? batch : JSON.stringify(batch),
    }),
  );
}

interface Created {
  readonly id: string;
}

export async function seedSite(
  domain = 'example.com',
): Promise<{ workspaceId: string; siteId: string }> {
  const workspace = await call<Created>('POST', '/api/workspaces', { name: 'Test workspace' });
  const site = await call<Created>('POST', '/api/sites', {
    workspaceId: workspace.body.data.id,
    name: 'Test site',
    domain,
    platform: 'astro',
    settings: { consent: 'none', gpc: true, excludeBots: true },
  });
  return { workspaceId: workspace.body.data.id, siteId: site.body.data.id };
}

export async function seedGoal(
  siteId: string,
  overrides: Record<string, unknown> = {},
): Promise<string> {
  const goal = await call<Created>('POST', `/api/sites/${siteId}/goals`, {
    key: 'cta',
    name: 'CTA click',
    type: 'click',
    settings: {},
    ...overrides,
  });
  return goal.body.data.id;
}

export async function seedExperiment(
  siteId: string,
  overrides: Record<string, unknown> = {},
): Promise<string> {
  const experiment = await call<Created>('POST', `/api/sites/${siteId}/experiments`, {
    key: 'homepage-hero',
    name: 'Homepage hero',
    page: { match: 'exact', path: '/' },
    variants: [
      { key: 'a', name: 'Control', weight: 50 },
      { key: 'b', name: 'Variant B', weight: 50 },
    ],
    primaryGoal: 'cta',
    ...overrides,
  });
  return experiment.body.data.id;
}

/** A site with a goal and a running 50/50 test. */
export async function seedRunningTest(): Promise<{
  siteId: string;
  experimentId: string;
  goalId: string;
}> {
  const { siteId } = await seedSite();
  const goalId = await seedGoal(siteId);
  const experimentId = await seedExperiment(siteId);
  await call('POST', `/api/experiments/${experimentId}/launch`);
  return { siteId, experimentId, goalId };
}

export async function count(sql: string, ...params: unknown[]): Promise<number> {
  const { env } = await import('cloudflare:workers');
  const row = await env.DB.prepare(sql)
    .bind(...params)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

const LONG_AGO = '2020-01-01T00:00:00.000Z';
const FILL_PAGE = JSON.stringify({ match: 'all', path: '/', ignoreQuery: true });
const FILL_VARIANTS = JSON.stringify([
  { key: 'a', name: 'A', weight: 50 },
  { key: 'b', name: 'B', weight: 50 },
]);

/** Adds `total` old experiments measuring the site's `cta` goal straight to D1, as years of tests would. */
export async function fillExperiments(
  siteId: string,
  status: 'running' | 'archived',
  total: number,
): Promise<void> {
  const { env } = await import('cloudflare:workers');
  const goal = await env.DB.prepare("SELECT id FROM goals WHERE site_id = ? AND key = 'cta'")
    .bind(siteId)
    .first<{ id: string }>();
  if (!goal) {
    throw new Error('Seed the cta goal before filling experiments');
  }
  await env.DB.prepare(
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?)
     INSERT INTO experiments (id, site_id, key, name, type, status, page, traffic, variants, primary_goal_id, created_at, updated_at)
     SELECT 'exp_fill_' || ? || '_' || i, ?, 'fill-' || i, 'Fill ' || i, 'ab', ?, ?, 100, ?, ?, ?, ? FROM n`,
  )
    .bind(total, siteId, siteId, status, FILL_PAGE, FILL_VARIANTS, goal.id, LONG_AGO, LONG_AGO)
    .run();
}

/** Adds `total` code goals to a site straight to D1. */
export async function fillGoals(siteId: string, total: number): Promise<void> {
  const { env } = await import('cloudflare:workers');
  await env.DB.prepare(
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?)
     INSERT INTO goals (id, site_id, key, name, type, settings, count, created_at, updated_at)
     SELECT 'goal_fill_' || ? || '_' || i, ?, 'fill-' || i, 'Fill ' || i, 'code', '{"event":"fill"}', 'once', ?, ? FROM n`,
  )
    .bind(total, siteId, siteId, LONG_AGO, LONG_AGO)
    .run();
}

export interface Flood<R> {
  /** Requests answered before the first 429. */
  readonly allowed: number;
  /** The first 429, or null if none came before the ceiling. */
  readonly limited: R | null;
}

/**
 * Sends requests until the first 429. Local rate-limit windows are aligned to the clock, so a
 * flood that crosses a minute boundary gets a fresh window: expect at least the limit to get
 * through, not exactly the limit, and set the ceiling past twice the limit.
 */
export async function floodUntilLimited<R extends { readonly status: number }>(
  send: (attempt: number) => Promise<R>,
  ceiling: number,
): Promise<Flood<R>> {
  for (let attempt = 0; attempt < ceiling; attempt += 1) {
    const result = await send(attempt);
    if (result.status === 429) {
      return { allowed: attempt, limited: result };
    }
  }
  return { allowed: ceiling, limited: null };
}
