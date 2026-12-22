import type { ExperimentStatus } from '@damascus/core';
import { describe, expect, it } from 'vitest';
import { countByFilter, filterExperiments, visibleFilters } from '../src/experiments/filters';

const experiments: ReadonlyArray<{ readonly id: string; readonly status: ExperimentStatus }> = [
  { id: 'running', status: 'running' },
  { id: 'paused', status: 'paused' },
  { id: 'draft', status: 'draft' },
  { id: 'completed', status: 'completed' },
  { id: 'archived', status: 'archived' },
];

describe('status filters', () => {
  it('counts paused tests as running, and leaves archived ones out of all', () => {
    expect(countByFilter(experiments)).toEqual({
      all: 4,
      running: 2,
      draft: 1,
      completed: 1,
      archived: 1,
    });
  });

  it('shows the experiments each filter covers', () => {
    const ids = (filter: Parameters<typeof filterExperiments>[1]) =>
      filterExperiments(experiments, filter).map((experiment) => experiment.id);
    expect(ids('all')).toEqual(['running', 'paused', 'draft', 'completed']);
    expect(ids('running')).toEqual(['running', 'paused']);
    expect(ids('archived')).toEqual(['archived']);
  });

  it('offers the archived filter only when something is archived or it is chosen', () => {
    const live = experiments.filter((experiment) => experiment.status !== 'archived');
    expect(visibleFilters(countByFilter(live), 'all')).toEqual([
      'all',
      'running',
      'draft',
      'completed',
    ]);
    expect(visibleFilters(countByFilter(live), 'archived')).toContain('archived');
    expect(visibleFilters(countByFilter(experiments), 'all')).toContain('archived');
  });
});
