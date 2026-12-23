import type { ExperimentStatus } from '@damascus/core';

export const STATUS_FILTERS = ['all', 'running', 'draft', 'completed', 'archived'] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export const FILTER_LABELS: Readonly<Record<StatusFilter, string>> = {
  all: 'All Experiments',
  running: 'Running',
  draft: 'Drafts',
  completed: 'Completed',
  archived: 'Archived',
};

/** What the table says when a filter is empty. All is empty only when every test is archived. */
export const EMPTY_FILTER_MESSAGES: Readonly<Record<StatusFilter, string>> = {
  all: 'Every experiment on this site is archived.',
  running: 'No running experiments on this site.',
  draft: 'No draft experiments on this site.',
  completed: 'No completed experiments on this site.',
  archived: 'No archived experiments on this site.',
};

/**
 * Running covers paused tests, which still hold their visitors. All leaves
 * archived tests out: they are finished and put away.
 */
const COVERS: Readonly<Record<StatusFilter, readonly ExperimentStatus[]>> = {
  all: ['draft', 'running', 'paused', 'completed'],
  running: ['running', 'paused'],
  draft: ['draft'],
  completed: ['completed'],
  archived: ['archived'],
};

interface HasStatus {
  readonly status: ExperimentStatus;
}

export function filterExperiments<T extends HasStatus>(
  experiments: readonly T[],
  filter: StatusFilter,
): T[] {
  return experiments.filter((experiment) => COVERS[filter].includes(experiment.status));
}

export type FilterCounts = Readonly<Record<StatusFilter, number>>;

export function countByFilter(experiments: readonly HasStatus[]): FilterCounts {
  return {
    all: filterExperiments(experiments, 'all').length,
    running: filterExperiments(experiments, 'running').length,
    draft: filterExperiments(experiments, 'draft').length,
    completed: filterExperiments(experiments, 'completed').length,
    archived: filterExperiments(experiments, 'archived').length,
  };
}

/** Archived appears once something is archived, or when the address asks for it. */
export function visibleFilters(counts: FilterCounts, current: StatusFilter): StatusFilter[] {
  return STATUS_FILTERS.filter(
    (filter) => filter !== 'archived' || counts.archived > 0 || current === 'archived',
  );
}
