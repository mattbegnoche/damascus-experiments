import type { Experiment } from '../api/schemas';

/** The sections of a finished test's page, in the order its tabs show them. */
export const EXPERIMENT_TABS = ['findings', 'results'] as const;
export type ExperimentTab = (typeof EXPERIMENT_TABS)[number];

export const TAB_LABELS: Readonly<Record<ExperimentTab, string>> = {
  findings: 'Findings',
  results: 'Results',
};

/** Whether the test ran and has ended: only then is there something to write up. */
export function ranAndEnded(experiment: Experiment): boolean {
  const hasEnded = experiment.status === 'completed' || experiment.status === 'archived';
  return hasEnded && experiment.periodStartedAt !== null;
}
