import type { EventBatch } from '@damascus/core';
import { pickVariant } from '@damascus/core';
import { describe, expect, it } from 'vitest';
import { isAllowedOrigin, mayBeStale, planEvents } from '../src/events/plan';
import type { SiteSnapshot } from '../src/snapshot';
import { VID } from './helpers';

const variants = [
  { key: 'a', weight: 50 },
  { key: 'b', weight: 50 },
];

const snapshot: SiteSnapshot = {
  version: 1,
  domain: 'example.com',
  manifest: {
    v: 1,
    site: 'site_abcdefghijklmnopqrst',
    rev: 1,
    settings: { consent: 'eu', gpc: true, excludeBots: true },
    experiments: [
      {
        key: 'hero',
        status: 'running',
        page: { match: 'all', path: '/', ignoreQuery: true },
        traffic: 100,
        variants,
        period: 3,
      },
      {
        key: 'paused',
        status: 'paused',
        page: { match: 'all', path: '/', ignoreQuery: true },
        traffic: 100,
        variants,
        period: 1,
      },
    ],
    goals: [
      {
        key: 'cta',
        name: 'CTA',
        type: 'click',
        count: 'once',
        settings: { page: { match: 'all', path: '/', ignoreQuery: true } },
      },
      {
        key: 'buy',
        name: 'Buy',
        type: 'code',
        count: 'every',
        value: 20,
        settings: { event: 'buy' },
      },
    ],
  },
  experimentIds: { hero: 'exp_hero00000000000000', paused: 'exp_paused000000000000' },
  goalIds: { cta: 'goal_cta00000000000000', buy: 'goal_buy00000000000000' },
  measuredBy: { cta: ['hero'], buy: ['hero', 'paused'] },
};

const real = pickVariant({ key: 'hero', traffic: 100, variants }, VID);

describe('planEvents', () => {
  it('keeps genuine exposures and drops the rest', () => {
    const intents = planEvents(snapshot, {
      s: snapshot.manifest.site,
      v: VID,
      e: [
        { t: 'x', k: 'hero', b: real, p: 3 },
        { t: 'x', k: 'hero', b: real === 'a' ? 'b' : 'a', p: 3 },
        { t: 'x', k: 'hero', b: real, p: 2 },
        { t: 'x', k: 'paused', b: 'a', p: 1 },
        { t: 'x', k: 'unknown', b: 'a', p: 1 },
      ],
    });
    expect(intents).toEqual([
      {
        kind: 'exposure',
        experimentId: 'exp_hero00000000000000',
        experimentKey: 'hero',
        period: 3,
        variant: real,
      },
    ]);
  });

  it('sends conversions to the running tests that measure the goal, with default values', () => {
    const intents = planEvents(snapshot, {
      s: snapshot.manifest.site,
      v: VID,
      e: [
        { t: 'c', g: 'buy' },
        { t: 'c', g: 'cta', n: 3 },
        { t: 'c', g: 'nope' },
      ],
    });
    expect(intents).toEqual([
      {
        kind: 'conversion',
        experimentId: 'exp_hero00000000000000',
        goalId: 'goal_buy00000000000000',
        goalKey: 'buy',
        value: 20,
        isRepeatable: true,
      },
      {
        kind: 'conversion',
        experimentId: 'exp_hero00000000000000',
        goalId: 'goal_cta00000000000000',
        goalKey: 'cta',
        value: 3,
        isRepeatable: false,
      },
    ]);
  });
});

describe('planEvents order', () => {
  it('lists exposures before conversions, whatever order the batch uses', () => {
    const intents = planEvents(snapshot, {
      s: snapshot.manifest.site,
      v: VID,
      e: [
        { t: 'c', g: 'cta' },
        { t: 'x', k: 'hero', b: real, p: 3 },
      ],
    });
    expect(intents.map((intent) => intent.kind)).toEqual(['exposure', 'conversion']);
  });
});

describe('mayBeStale', () => {
  const batch = (e: EventBatch['e']): EventBatch => ({ s: snapshot.manifest.site, v: VID, e });

  it('trusts the snapshot for events it can place, even rejected ones', () => {
    expect(mayBeStale(snapshot, batch([{ t: 'x', k: 'hero', b: real, p: 3 }]))).toBe(false);
    expect(mayBeStale(snapshot, batch([{ t: 'x', k: 'hero', b: real, p: 2 }]))).toBe(false);
    expect(
      mayBeStale(snapshot, batch([{ t: 'x', k: 'hero', b: real === 'a' ? 'b' : 'a', p: 3 }])),
    ).toBe(false);
    expect(mayBeStale(snapshot, batch([{ t: 'c', g: 'cta' }]))).toBe(false);
  });

  it('doubts it for a later period, a test it lacks, or a goal it lacks', () => {
    expect(mayBeStale(snapshot, batch([{ t: 'x', k: 'hero', b: real, p: 4 }]))).toBe(true);
    expect(mayBeStale(snapshot, batch([{ t: 'x', k: 'paused', b: 'a', p: 1 }]))).toBe(true);
    expect(mayBeStale(snapshot, batch([{ t: 'x', k: 'new-test', b: 'a', p: 1 }]))).toBe(true);
    expect(mayBeStale(snapshot, batch([{ t: 'c', g: 'signup' }]))).toBe(true);
  });

  it('doubts it for a visitor outside the traffic share it knows', () => {
    const noTraffic: SiteSnapshot = {
      ...snapshot,
      manifest: {
        ...snapshot.manifest,
        experiments: snapshot.manifest.experiments.map((experiment) =>
          experiment.key === 'hero' ? { ...experiment, traffic: 0 } : experiment,
        ),
      },
    };
    expect(mayBeStale(noTraffic, batch([{ t: 'x', k: 'hero', b: real, p: 3 }]))).toBe(true);
  });
});

describe('isAllowedOrigin', () => {
  it.each([
    ['https://example.com', 'example.com', true],
    ['https://www.example.com', 'example.com', true],
    ['https://example.com.evil.test', 'example.com', false],
    ['https://notexample.com', 'example.com', false],
    ['http://localhost:4321', 'localhost', true],
    ['http://127.0.0.1:3000', 'localhost', true],
    ['http://app.localhost', 'localhost', true],
    ['https://example.com', 'localhost', false],
    ['null', 'example.com', false],
    [undefined, 'example.com', false],
  ])('%s for %s is %s', (origin, domain, expected) => {
    expect(isAllowedOrigin(origin, domain)).toBe(expected);
  });
});
