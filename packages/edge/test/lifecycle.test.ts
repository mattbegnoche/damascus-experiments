import { describe, expect, it } from 'vitest';
import type { Experiment } from '../src/db/rows';
import { ApiError } from '../src/errors';
import { planEdit, transition } from '../src/experiments/lifecycle';

const NOW = '2026-12-21T12:00:00.000Z';

const experiment = (overrides: Partial<Experiment> = {}): Experiment => ({
  id: 'exp_abcdefghijklmnopqrst',
  siteId: 'site_abcdefghijklmnopqrst',
  key: 'homepage-hero',
  name: 'Homepage hero',
  hypothesis: null,
  type: 'ab',
  status: 'running',
  page: { match: 'exact', path: '/', ignoreQuery: true },
  audience: null,
  traffic: 100,
  variants: [
    { key: 'a', name: 'Control', weight: 50 },
    { key: 'b', name: 'B', weight: 50 },
  ],
  primaryGoalId: 'goal_aaaaaaaaaaaaaaaaaaaa',
  secondaryGoalIds: [],
  winner: null,
  period: 1,
  periodStartedAt: '2026-12-01T00:00:00.000Z',
  startedAt: '2026-12-01T00:00:00.000Z',
  endedAt: null,
  createdAt: '2026-11-30T00:00:00.000Z',
  updatedAt: '2026-11-30T00:00:00.000Z',
  ...overrides,
});

describe('transition', () => {
  it('launches a draft into its first period', () => {
    expect(transition(experiment({ status: 'draft' }), 'launch', NOW)).toEqual({
      status: 'running',
      period: 1,
      periodStartedAt: NOW,
      startedAt: NOW,
    });
  });

  it('keeps the first end date when archiving a finished test', () => {
    const finished = experiment({ status: 'completed', endedAt: '2026-12-10T00:00:00.000Z' });
    expect(transition(finished, 'archive', NOW)).toEqual({
      status: 'archived',
      endedAt: '2026-12-10T00:00:00.000Z',
    });
    expect(transition(experiment({ status: 'draft' }), 'archive', NOW)).toEqual({
      status: 'archived',
      endedAt: NOW,
    });
  });

  it.each([
    ['launch', 'running'],
    ['pause', 'paused'],
    ['resume', 'running'],
    ['winner', 'draft'],
    ['archive', 'running'],
  ] as const)('refuses to %s a %s experiment', (action, status) => {
    expect(() => transition(experiment({ status }), action, NOW, 'b')).toThrow(ApiError);
  });
});

describe('planEdit', () => {
  it('starts a new period when a running test changes its split', () => {
    const plan = planEdit(
      experiment(),
      {
        variants: [
          { key: 'a', name: 'Control', weight: 70 },
          { key: 'b', name: 'B', weight: 30 },
        ],
      },
      NOW,
    );
    expect(plan).toMatchObject({
      startsNewPeriod: true,
      changes: { period: 2, periodStartedAt: NOW },
    });
  });

  it('keeps the period for a variant rename or the same primary goal', () => {
    const renamed = planEdit(
      experiment(),
      {
        variants: [
          { key: 'a', name: 'Original', weight: 50 },
          { key: 'b', name: 'Shorter', weight: 50 },
        ],
        primaryGoalId: 'goal_aaaaaaaaaaaaaaaaaaaa',
      },
      NOW,
    );
    expect(renamed.startsNewPeriod).toBe(false);
  });

  it('starts a new period when a paused test changes its primary goal', () => {
    const plan = planEdit(
      experiment({ status: 'paused' }),
      { primaryGoalId: 'goal_bbbbbbbbbbbbbbbbbbbb' },
      NOW,
    );
    expect(plan.startsNewPeriod).toBe(true);
  });

  it('lets a draft change its split without a new period', () => {
    const plan = planEdit(
      experiment({ status: 'draft' }),
      {
        variants: [
          { key: 'a', name: 'Control', weight: 70 },
          { key: 'b', name: 'B', weight: 30 },
        ],
      },
      NOW,
    );
    expect(plan.startsNewPeriod).toBe(false);
  });

  it('clears an empty hypothesis', () => {
    expect(planEdit(experiment(), { hypothesis: '' }, NOW).changes.hypothesis).toBeNull();
  });

  it('only renames finished tests', () => {
    expect(() => planEdit(experiment({ status: 'archived' }), { traffic: 10 }, NOW)).toThrow(
      ApiError,
    );
    expect(planEdit(experiment({ status: 'archived' }), { name: 'Old test' }, NOW).changes).toEqual(
      { name: 'Old test' },
    );
  });
});
