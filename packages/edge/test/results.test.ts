import type { Analysis } from '@damascus/core';
import { pickVariant } from '@damascus/core';
import { describe, expect, it } from 'vitest';
import { call, seedExperiment, seedGoal, seedRunningTest, seedSite, sendEvents } from './helpers';

interface Results {
  readonly experiment: { readonly key: string; readonly period: number };
  readonly goals: ReadonlyArray<{
    readonly key: string;
    readonly isPrimary: boolean;
    readonly analysis: Analysis;
    readonly totals: Readonly<Record<string, { readonly events: number; readonly value: number }>>;
  }>;
}

const VARIANTS = [
  { key: 'a', weight: 50 },
  { key: 'b', weight: 50 },
];
const visitors = Array.from(
  { length: 40 },
  (_, index) => `visitor${String(index).padStart(12, '0')}`,
);

describe('GET /api/experiments/:id/results', () => {
  it('runs the whole loop: create, launch, events, results', async () => {
    const { siteId, experimentId } = await seedRunningTest();
    for (const [index, vid] of visitors.entries()) {
      const variant = pickVariant({ key: 'homepage-hero', traffic: 100, variants: VARIANTS }, vid);
      await sendEvents({
        s: siteId,
        v: vid,
        e: [
          { t: 'x', k: 'homepage-hero', b: variant, p: 1 },
          ...(index % 4 === 0 ? [{ t: 'c' as const, g: 'cta' }] : []),
        ],
      });
    }
    const reply = await call<Results>('GET', `/api/experiments/${experimentId}/results`);
    expect(reply.status).toBe(200);
    const [primary] = reply.body.data.goals;
    expect(primary).toMatchObject({ key: 'cta', isPrimary: true });
    const totals = primary?.analysis.variants.reduce(
      (sum, variant) => ({
        visitors: sum.visitors + variant.visitors,
        conversions: sum.conversions + variant.conversions,
      }),
      { visitors: 0, conversions: 0 },
    );
    expect(totals).toEqual({ visitors: 40, conversions: 10 });
    expect(primary?.analysis.verdict.status).toBe('waiting');
    expect(primary?.analysis.srm.mismatch).toBe(false);
    expect(Object.values(primary?.totals ?? {}).reduce((sum, total) => sum + total.events, 0)).toBe(
      10,
    );
  });

  it('refuses results for a draft', async () => {
    const { siteId } = await seedSite();
    await seedGoal(siteId);
    const experimentId = await seedExperiment(siteId);
    const reply = await call('GET', `/api/experiments/${experimentId}/results`);
    expect(reply.status).toBe(409);
    expect(reply.body.error?.code).toBe('not_launched');
  });

  it('starts counting again in a new period', async () => {
    const { siteId, experimentId } = await seedRunningTest();
    const vid = visitors[0] ?? '';
    const variant = pickVariant({ key: 'homepage-hero', traffic: 100, variants: VARIANTS }, vid);
    await sendEvents({ s: siteId, v: vid, e: [{ t: 'x', k: 'homepage-hero', b: variant, p: 1 }] });
    await call('PATCH', `/api/experiments/${experimentId}`, {
      variants: [
        { key: 'a', name: 'Control', weight: 60 },
        { key: 'b', name: 'Variant B', weight: 40 },
      ],
    });
    const reply = await call<Results>('GET', `/api/experiments/${experimentId}/results`);
    expect(reply.body.data.experiment.period).toBe(2);
    expect(reply.body.data.goals[0]?.analysis.variants.every((item) => item.visitors === 0)).toBe(
      true,
    );
  });
});
