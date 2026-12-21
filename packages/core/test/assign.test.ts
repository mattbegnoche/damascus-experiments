import { describe, expect, it } from 'vitest';
import type { AssignableExperiment } from '../src/assign';
import { assign, CONTROL_KEY, inTraffic, parseForce, pickVariant } from '../src/assign';

const experiment = (overrides: Partial<AssignableExperiment> = {}): AssignableExperiment => ({
  key: 'homepage-hero',
  traffic: 100,
  variants: [
    { key: 'a', weight: 50 },
    { key: 'b', weight: 50 },
  ],
  ...overrides,
});

const visitorIds = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => `visitor${index.toString().padStart(12, '0')}`);

const share = (values: Array<string | null>, target: string | null): number =>
  values.filter((value) => value === target).length / values.length;

describe('pickVariant', () => {
  it('gives a visitor the same variant every time', () => {
    const exp = experiment();
    for (const vid of visitorIds(50)) {
      expect(pickVariant(exp, vid)).toBe(pickVariant(exp, vid));
    }
  });

  it('splits 100,000 visitors evenly to within one percentage point', () => {
    const picks = visitorIds(100_000).map((vid) => pickVariant(experiment(), vid));
    expect(share(picks, 'a')).toBeCloseTo(0.5, 1);
    expect(Math.abs(share(picks, 'a') - 0.5)).toBeLessThan(0.01);
  });

  it('follows unequal weights', () => {
    const exp = experiment({
      variants: [
        { key: 'a', weight: 80 },
        { key: 'b', weight: 20 },
      ],
    });
    const picks = visitorIds(50_000).map((vid) => pickVariant(exp, vid));
    expect(Math.abs(share(picks, 'b') - 0.2)).toBeLessThan(0.01);
  });

  it('spreads visitors across three variants', () => {
    const exp = experiment({
      variants: [
        { key: 'a', weight: 34 },
        { key: 'b', weight: 33 },
        { key: 'c', weight: 33 },
      ],
    });
    const picks = visitorIds(60_000).map((vid) => pickVariant(exp, vid));
    for (const key of ['a', 'b', 'c']) {
      expect(Math.abs(share(picks, key) - 1 / 3)).toBeLessThan(0.015);
    }
  });

  it('falls back to proportional buckets when weights do not add up to 100', () => {
    const exp = experiment({
      variants: [
        { key: 'a', weight: 1 },
        { key: 'b', weight: 3 },
      ],
    });
    const picks = visitorIds(40_000).map((vid) => pickVariant(exp, vid));
    expect(Math.abs(share(picks, 'b') - 0.75)).toBeLessThan(0.015);
  });

  it('assigns independently per experiment', () => {
    const first = visitorIds(20_000).map((vid) => pickVariant(experiment({ key: 'one' }), vid));
    const second = visitorIds(20_000).map((vid) => pickVariant(experiment({ key: 'two' }), vid));
    const agree = first.filter((value, index) => value === second[index]).length / first.length;
    expect(Math.abs(agree - 0.5)).toBeLessThan(0.02);
  });
});

describe('inTraffic', () => {
  it('includes nobody at 0% and everybody at 100%', () => {
    const ids = visitorIds(2_000);
    expect(ids.some((vid) => inTraffic('homepage-hero', vid, 0))).toBe(false);
    expect(ids.every((vid) => inTraffic('homepage-hero', vid, 100))).toBe(true);
  });

  it('includes about half of visitors at 50%', () => {
    const ids = visitorIds(50_000);
    const included = ids.filter((vid) => inTraffic('homepage-hero', vid, 50)).length / ids.length;
    expect(Math.abs(included - 0.5)).toBeLessThan(0.01);
  });

  it('only ever adds visitors when traffic goes up', () => {
    for (const vid of visitorIds(5_000)) {
      if (inTraffic('homepage-hero', vid, 30)) {
        expect(inTraffic('homepage-hero', vid, 60)).toBe(true);
      }
    }
  });
});

describe('assign', () => {
  it('returns null for visitors outside the traffic share', () => {
    const exp = experiment({ traffic: 0 });
    expect(assign(exp, 'visitor000000000001', {})).toBeNull();
  });

  it('returns null when the audience does not match', () => {
    const exp = experiment({
      audience: { match: 'all', rules: [{ field: 'device', op: 'is', value: 'mobile' }] },
    });
    expect(assign(exp, 'visitor000000000001', { device: 'desktop' })).toBeNull();
  });

  it('returns the picked variant when the visitor is in traffic and in the audience', () => {
    const exp = experiment({
      audience: { match: 'all', rules: [{ field: 'device', op: 'is', value: 'desktop' }] },
    });
    const vid = 'visitor000000000001';
    expect(assign(exp, vid, { device: 'desktop' })).toBe(pickVariant(exp, vid));
  });

  it('never switches a visitor when traffic is raised from 50% to 100%', () => {
    for (const vid of visitorIds(5_000)) {
      const before = assign(experiment({ traffic: 50 }), vid, {});
      const after = assign(experiment({ traffic: 100 }), vid, {});
      if (before !== null) {
        expect(after).toBe(before);
      }
    }
  });

  it('treats the first variant as control', () => {
    expect(CONTROL_KEY).toBe('a');
  });
});

describe('parseForce', () => {
  it('reads one forced variant from a query string', () => {
    expect(parseForce('?dx_force=homepage-hero:b')).toEqual({ 'homepage-hero': 'b' });
  });

  it('reads several comma-separated pairs from URLSearchParams', () => {
    const params = new URLSearchParams('dx_force=homepage-hero:b,pricing-order:a');
    expect(parseForce(params)).toEqual({ 'homepage-hero': 'b', 'pricing-order': 'a' });
  });

  it('ignores malformed pairs and invalid keys', () => {
    expect(parseForce('?dx_force=nocolon,Bad Key:b,ok:,:b,fine:c')).toEqual({ fine: 'c' });
  });

  it('returns an empty object when nothing is forced', () => {
    expect(parseForce('?utm_source=x')).toEqual({});
  });
});
