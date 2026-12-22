import { env } from 'cloudflare:workers';
import type { EventBatch } from '@damascus/core';
import { inTraffic, pickVariant } from '@damascus/core';
import { describe, expect, it } from 'vitest';
import {
  call,
  count,
  floodUntilLimited,
  PUBLIC_LIMIT,
  seedExperiment,
  seedGoal,
  seedRunningTest,
  seedSite,
  sendEvents,
  VID,
} from './helpers';

const VARIANTS = [
  { key: 'a', weight: 50 },
  { key: 'b', weight: 50 },
];
const genuine = (vid: string, traffic = 100): string =>
  pickVariant({ key: 'homepage-hero', traffic, variants: VARIANTS }, vid);
const otherThan = (variant: string): string => (variant === 'a' ? 'b' : 'a');

const exposure = (siteId: string, vid = VID, variant = genuine(vid), period = 1): EventBatch => ({
  s: siteId,
  v: vid,
  e: [{ t: 'x', k: 'homepage-hero', b: variant, p: period }],
  d: 'desktop',
  u: '/',
});
const conversion = (siteId: string, goal = 'cta', value?: number, vid = VID): EventBatch => ({
  s: siteId,
  v: vid,
  e: [{ t: 'c', g: goal, ...(value === undefined ? {} : { n: value }) }],
});

const exposures = (experimentId: string) =>
  count('SELECT COUNT(*) AS n FROM exposures WHERE experiment_id = ?', experimentId);
const exposuresIn = (experimentId: string, period: number) =>
  count(
    'SELECT COUNT(*) AS n FROM exposures WHERE experiment_id = ? AND period = ?',
    experimentId,
    period,
  );
const conversions = (experimentId: string) =>
  count('SELECT COUNT(*) AS n FROM conversions WHERE experiment_id = ?', experimentId);

/** Moves a running test to a new period in D1 only, the way another isolate's change looks from here. */
async function startPeriodBehindTheCache(experimentId: string, period: number): Promise<void> {
  await env.DB.prepare('UPDATE experiments SET period = ?, period_started_at = ? WHERE id = ?')
    .bind(period, new Date().toISOString(), experimentId)
    .run();
}

describe('POST /e', () => {
  it('stores an exposure once per visitor and period', async () => {
    const { siteId, experimentId } = await seedRunningTest();
    expect((await sendEvents(exposure(siteId))).status).toBe(204);
    expect((await sendEvents(exposure(siteId))).status).toBe(204);
    expect(await exposures(experimentId)).toBe(1);
    expect(
      await count(
        'SELECT COUNT(*) AS n FROM exposures WHERE experiment_id = ? AND variant = ?',
        experimentId,
        genuine(VID),
      ),
    ).toBe(1);
  });

  it("takes the device from the beacon's user agent when the batch leaves it out", async () => {
    const { siteId, experimentId } = await seedRunningTest();
    const { d: _device, ...withoutDevice } = exposure(siteId);
    const iphone =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
    await sendEvents(withoutDevice, { 'user-agent': iphone });
    expect(
      await count(
        "SELECT COUNT(*) AS n FROM exposures WHERE experiment_id = ? AND device = 'mobile'",
        experimentId,
      ),
    ).toBe(1);
  });

  it('drops a variant the visitor would not get, and a stale period', async () => {
    const { siteId, experimentId } = await seedRunningTest();
    await sendEvents(exposure(siteId, VID, otherThan(genuine(VID))));
    await sendEvents(exposure(siteId, VID, genuine(VID), 2));
    expect(await exposures(experimentId)).toBe(0);
  });

  it('drops an exposure for a visitor outside the traffic share', async () => {
    const { siteId } = await seedSite();
    await seedGoal(siteId);
    const experimentId = await seedExperiment(siteId, { traffic: 50 });
    await call('POST', `/api/experiments/${experimentId}/launch`);
    const outside = Array.from(
      { length: 50 },
      (_, index) => `outsider${String(index).padStart(10, '0')}`,
    ).find((vid) => !inTraffic('homepage-hero', vid, 50));
    expect(outside).toBeDefined();
    await sendEvents(exposure(siteId, outside, genuine(outside ?? '', 50)));
    expect(await exposures(experimentId)).toBe(0);
  });

  it('drops exposures for a paused test', async () => {
    const { siteId, experimentId } = await seedRunningTest();
    await call('POST', `/api/experiments/${experimentId}/pause`);
    await sendEvents(exposure(siteId));
    expect(await exposures(experimentId)).toBe(0);
  });

  it('counts a conversion only for a visitor who saw the test', async () => {
    const { siteId, experimentId } = await seedRunningTest();
    await sendEvents(conversion(siteId));
    expect(await conversions(experimentId)).toBe(0);
    await sendEvents(exposure(siteId));
    await sendEvents(conversion(siteId));
    await sendEvents(conversion(siteId));
    expect(await conversions(experimentId)).toBe(1);
    expect(
      await count('SELECT count AS n FROM conversions WHERE experiment_id = ?', experimentId),
    ).toBe(1);
  });

  it('adds up repeat conversions and values for "every time" goals', async () => {
    const { siteId } = await seedSite();
    await seedGoal(siteId);
    await seedGoal(siteId, {
      key: 'buy',
      type: 'code',
      count: 'every',
      value: 10,
      settings: { event: 'buy' },
    });
    const experimentId = await seedExperiment(siteId, { secondaryGoals: ['buy'] });
    await call('POST', `/api/experiments/${experimentId}/launch`);
    await sendEvents(exposure(siteId));
    await sendEvents(conversion(siteId, 'buy', 5));
    await sendEvents(conversion(siteId, 'buy'));
    expect(
      await count('SELECT count AS n FROM conversions WHERE experiment_id = ?', experimentId),
    ).toBe(2);
    expect(
      await count('SELECT value AS n FROM conversions WHERE experiment_id = ?', experimentId),
    ).toBe(15);
  });

  it('stores an exposure and a conversion sent in one batch', async () => {
    const { siteId, experimentId } = await seedRunningTest();
    await sendEvents({ s: siteId, v: VID, e: [...exposure(siteId).e, { t: 'c', g: 'cta' }] });
    expect(await exposures(experimentId)).toBe(1);
    expect(await conversions(experimentId)).toBe(1);
  });

  it('stores exposures before conversions, in whatever order a batch lists them', async () => {
    const { siteId, experimentId } = await seedRunningTest();
    await sendEvents({ s: siteId, v: VID, e: [{ t: 'c', g: 'cta' }, ...exposure(siteId).e] });
    expect(await exposures(experimentId)).toBe(1);
    expect(await conversions(experimentId)).toBe(1);
  });

  it('checks D1 when an exposure names a period the cached snapshot has not seen', async () => {
    const { siteId, experimentId } = await seedRunningTest();
    await startPeriodBehindTheCache(experimentId, 2);
    await sendEvents(exposure(siteId, VID, genuine(VID), 2));
    expect(await exposuresIn(experimentId, 2)).toBe(1);
  });

  it('counts a conversion in the period D1 has, even when the cached snapshot is behind', async () => {
    const { siteId, experimentId } = await seedRunningTest();
    await startPeriodBehindTheCache(experimentId, 2);
    // Stored through another isolate that already knew about period 2.
    await env.DB.prepare(
      "INSERT INTO exposures (experiment_id, period, vid, variant, device, exposed_at) VALUES (?, 2, ?, ?, 'desktop', ?)",
    )
      .bind(experimentId, VID, genuine(VID), new Date().toISOString())
      .run();
    await sendEvents(conversion(siteId));
    expect(
      await count(
        'SELECT COUNT(*) AS n FROM conversions WHERE experiment_id = ? AND period = 2',
        experimentId,
      ),
    ).toBe(1);
  });

  it('quietly ignores bots and unknown sites', async () => {
    const { siteId, experimentId } = await seedRunningTest();
    const bot = await sendEvents(exposure(siteId), {
      'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)',
    });
    expect(bot.status).toBe(204);
    expect((await sendEvents(exposure('site_abcdefghijklmnopqrst'))).status).toBe(204);
    expect(await exposures(experimentId)).toBe(0);
  });

  it("accepts the site's domain and subdomains, and rejects other origins", async () => {
    const { siteId, experimentId } = await seedRunningTest();
    expect((await sendEvents(exposure(siteId), { origin: 'https://evil.test' })).status).toBe(403);
    expect((await sendEvents(exposure(siteId), { origin: 'https://notexample.com' })).status).toBe(
      403,
    );
    expect((await sendEvents(exposure(siteId), { origin: '' })).status).toBe(403);
    expect(await exposures(experimentId)).toBe(0);
    expect((await sendEvents(exposure(siteId), { origin: 'https://www.example.com' })).status).toBe(
      204,
    );
    expect(await exposures(experimentId)).toBe(1);
  });

  it('accepts local origins for a localhost site', async () => {
    const { siteId } = await seedSite('localhost');
    await seedGoal(siteId);
    const experimentId = await seedExperiment(siteId);
    await call('POST', `/api/experiments/${experimentId}/launch`);
    expect((await sendEvents(exposure(siteId), { origin: 'http://localhost:4321' })).status).toBe(
      204,
    );
    expect(await exposures(experimentId)).toBe(1);
  });

  it('rejects oversized and malformed bodies', async () => {
    const { siteId } = await seedRunningTest();
    expect((await sendEvents('x'.repeat(9 * 1024))).status).toBe(413);
    expect((await sendEvents('not json')).status).toBe(400);
    expect((await sendEvents(JSON.stringify({ s: siteId }))).status).toBe(400);
  });

  it('rate-limits a flood from one address, whatever sites it names', async () => {
    // Addresses of their own keep this flood away from the other tests' budgets.
    const site = (attempt: number): string => `site_flood${String(attempt).padStart(15, '0')}`;
    const flood = await floodUntilLimited(
      (attempt) => sendEvents(conversion(site(attempt)), { 'cf-connecting-ip': '203.0.113.50' }),
      2 * PUBLIC_LIMIT + 10,
    );
    expect(flood.limited).not.toBeNull();
    expect(flood.allowed).toBeGreaterThanOrEqual(PUBLIC_LIMIT);
    const other = await sendEvents(conversion(site(0)), { 'cf-connecting-ip': '203.0.113.51' });
    expect(other.status).toBe(204);
  });

  it('answers a CORS preflight', async () => {
    const { exports } = await import('cloudflare:workers');
    const response = await exports.default.fetch(
      new Request('https://damascus.test/e', {
        method: 'OPTIONS',
        headers: { origin: 'https://example.com', 'access-control-request-method': 'POST' },
      }),
    );
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
  });
});
