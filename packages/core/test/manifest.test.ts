import { describe, expect, it } from 'vitest';
import type { ManifestExperimentSource } from '../src/manifest';
import { buildManifest, emptyManifest } from '../src/manifest';
import type { Audience } from '../src/schema/audience';
import type { GoalDefinition } from '../src/schema/goal';
import { manifestSchema } from '../src/schema/manifest';

const site = {
  id: 'site_abcdefghijklmnopqrst',
  settings: { consent: 'eu', gpc: true, excludeBots: true },
} as const;

const experiment = (overrides: Partial<ManifestExperimentSource>): ManifestExperimentSource => ({
  key: 'homepage-aa',
  status: 'running',
  page: { match: 'exact', path: '/', ignoreQuery: true },
  audience: null,
  traffic: 100,
  variants: [
    { key: 'a', name: 'Control', weight: 50 },
    { key: 'b', name: 'B', weight: 50 },
  ],
  winner: null,
  period: 1,
  primaryGoal: 'cta',
  secondaryGoals: [],
  ...overrides,
});

const goal = (key: string): GoalDefinition => ({
  key,
  name: key,
  type: 'click',
  count: 'once',
  settings: { page: { match: 'all', path: '/', ignoreQuery: true } },
});

describe('buildManifest', () => {
  it('includes running, paused and decided tests, and leaves out the rest', () => {
    const manifest = buildManifest(
      site,
      [
        experiment({ key: 'running' }),
        experiment({ key: 'paused', status: 'paused' }),
        experiment({ key: 'decided', status: 'completed', winner: 'b' }),
        experiment({ key: 'undecided', status: 'completed', winner: null }),
        experiment({ key: 'draft', status: 'draft' }),
        experiment({ key: 'archived', status: 'archived', winner: 'b' }),
      ],
      [goal('cta')],
      42,
    );
    expect(manifest.experiments.map((exp) => exp.key)).toEqual(['running', 'paused', 'decided']);
    expect(manifest.rev).toBe(42);
  });

  it('keeps only the fields the SDKs need', () => {
    const manifest = buildManifest(site, [experiment({})], [goal('cta')], 1);
    expect(manifest.experiments[0]).toEqual({
      key: 'homepage-aa',
      status: 'running',
      page: { match: 'exact', path: '/', ignoreQuery: true },
      traffic: 100,
      variants: [
        { key: 'a', weight: 50 },
        { key: 'b', weight: 50 },
      ],
      period: 1,
    });
  });

  it('carries the audience and winner when there are any', () => {
    const audience: Audience = {
      match: 'all',
      rules: [{ field: 'device', op: 'is', value: 'mobile' }],
    };
    const manifest = buildManifest(
      site,
      [experiment({ audience }), experiment({ key: 'done', status: 'completed', winner: 'b' })],
      [],
      1,
    );
    expect(manifest.experiments[0]?.audience).toEqual(audience);
    expect(manifest.experiments[1]?.winner).toBe('b');
  });

  it('lists only the goals that running tests measure', () => {
    const manifest = buildManifest(
      site,
      [
        experiment({ primaryGoal: 'cta', secondaryGoals: ['scroll'] }),
        experiment({ key: 'paused', status: 'paused', primaryGoal: 'paused-goal' }),
      ],
      [goal('cta'), goal('scroll'), goal('paused-goal'), goal('unused')],
      1,
    );
    expect(manifest.goals.map((item) => item.key)).toEqual(['cta', 'scroll']);
  });

  it('produces a manifest the SDKs accept', () => {
    const manifest = buildManifest(site, [experiment({})], [goal('cta')], 1);
    expect(manifestSchema.parse(manifest)).toEqual(manifest);
  });
});

describe('emptyManifest', () => {
  it('has no tests, so every visitor sees control', () => {
    const manifest = emptyManifest('site_abcdefghijklmnopqrst');
    expect(manifest.experiments).toEqual([]);
    expect(manifest.goals).toEqual([]);
    expect(manifestSchema.safeParse(manifest).success).toBe(true);
  });
});
