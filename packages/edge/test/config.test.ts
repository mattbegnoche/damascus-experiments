import { env } from 'cloudflare:workers';
import type { Manifest } from '@damascus/core';
import { manifestSchema } from '@damascus/core/schema';
import { describe, expect, it } from 'vitest';
import {
  call,
  fillExperiments,
  floodUntilLimited,
  PUBLIC_LIMIT,
  seedExperiment,
  seedGoal,
  seedSite,
} from './helpers';

const getConfig = (siteId: string) =>
  call<never>('GET', `/config/${siteId}`, undefined, { token: null });

describe('GET /config/:siteId', () => {
  it('answers 404 for unknown and malformed site keys', async () => {
    expect((await getConfig('site_abcdefghijklmnopqrst')).status).toBe(404);
    expect((await getConfig('nope')).status).toBe(404);
  });

  it('serves a manifest without drafts, cacheable and open to any origin', async () => {
    const { siteId } = await seedSite();
    await seedGoal(siteId);
    await seedExperiment(siteId);
    const reply = await getConfig(siteId);
    expect(reply.status).toBe(200);
    expect(reply.headers.get('cache-control')).toBe('public, max-age=60');
    expect(reply.headers.get('access-control-allow-origin')).toBe('*');
    const manifest = reply.body as unknown as Manifest;
    expect(manifestSchema.parse(manifest)).toEqual(manifest);
    expect(manifest).toMatchObject({ v: 1, site: siteId, experiments: [], goals: [] });
  });

  it('puts a launched test and its goal into KV and the manifest', async () => {
    const { siteId } = await seedSite();
    await seedGoal(siteId);
    const experimentId = await seedExperiment(siteId);
    await call('POST', `/api/experiments/${experimentId}/launch`);
    const stored = await env.CONFIG.get<{ manifest: Manifest }>(`snapshot:${siteId}`, 'json');
    expect(stored?.manifest.experiments.map((experiment) => experiment.key)).toEqual([
      'homepage-hero',
    ]);
    const manifest = (await getConfig(siteId)).body as unknown as Manifest;
    expect(manifest.experiments[0]).toMatchObject({
      key: 'homepage-hero',
      status: 'running',
      period: 1,
    });
    expect(manifest.goals.map((goal) => goal.key)).toEqual(['cta']);
  });

  it('serves a new test on a site with hundreds of archived ones', async () => {
    const { siteId } = await seedSite();
    await seedGoal(siteId);
    await fillExperiments(siteId, 'archived', 500);
    const experimentId = await seedExperiment(siteId);
    await call('POST', `/api/experiments/${experimentId}/launch`);
    const manifest = (await getConfig(siteId)).body as unknown as Manifest;
    expect(manifest.experiments.map((experiment) => experiment.key)).toEqual(['homepage-hero']);
  });

  it('rate-limits a flood from one address', async () => {
    const from = (address: string) => ({ token: null, headers: { 'cf-connecting-ip': address } });
    const flood = await floodUntilLimited(
      () => call('GET', '/config/site_abcdefghijklmnopqrst', undefined, from('203.0.113.60')),
      2 * PUBLIC_LIMIT + 10,
    );
    expect(flood.allowed).toBeGreaterThanOrEqual(PUBLIC_LIMIT);
    expect(flood.limited?.body.error?.code).toBe('rate_limited');
    expect(flood.limited?.headers.get('access-control-allow-origin')).toBe('*');
    const other = await call(
      'GET',
      '/config/site_abcdefghijklmnopqrst',
      undefined,
      from('203.0.113.61'),
    );
    expect(other.status).toBe(404);
  });
});
