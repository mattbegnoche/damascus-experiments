import type { ExperimentStatus, ExperimentUpdate, Variant } from '@damascus/core';
import type { ExperimentChanges } from '../db/experiments';
import type { Experiment } from '../db/rows';
import { ApiError } from '../errors';

export const ACTIONS = ['launch', 'pause', 'resume', 'winner', 'archive'] as const;
export type Action = (typeof ACTIONS)[number];

const ALLOWED_FROM: Readonly<Record<Action, readonly ExperimentStatus[]>> = {
  launch: ['draft'],
  pause: ['running'],
  resume: ['paused'],
  winner: ['running', 'paused'],
  archive: ['draft', 'paused', 'completed'],
};

const VERBS: Readonly<Record<Action, string>> = {
  launch: 'launch',
  pause: 'pause',
  resume: 'resume',
  winner: 'declare a winner for',
  archive: 'archive',
};

/** The stored changes for a status action, or a 409 when the test's status doesn't allow it. */
export function transition(
  experiment: Experiment,
  action: Action,
  now: string,
  winner?: string,
): ExperimentChanges {
  if (!ALLOWED_FROM[action].includes(experiment.status)) {
    throw new ApiError(
      409,
      'invalid_status',
      `Can't ${VERBS[action]} a ${experiment.status} experiment`,
    );
  }
  switch (action) {
    case 'launch':
      return { status: 'running', period: 1, periodStartedAt: now, startedAt: now };
    case 'pause':
      return { status: 'paused' };
    case 'resume':
      return { status: 'running' };
    case 'winner':
      if (!experiment.variants.some((variant) => variant.key === winner)) {
        throw new ApiError(
          400,
          'invalid_input',
          `"${winner}" is not one of this experiment's variants`,
        );
      }
      return { status: 'completed', winner: winner ?? null, endedAt: now };
    case 'archive':
      return { status: 'archived', endedAt: experiment.endedAt ?? now };
  }
}

/** An edit after goal keys have been resolved to IDs. */
export type ResolvedUpdate = Omit<ExperimentUpdate, 'primaryGoal' | 'secondaryGoals'> & {
  readonly primaryGoalId?: string;
  readonly secondaryGoalIds?: readonly string[];
};

export interface EditPlan {
  readonly changes: ExperimentChanges;
  /** The split or the primary goal changed on a launched test, so results start over. */
  readonly startsNewPeriod: boolean;
}

const FINISHED_EDITABLE: ReadonlySet<string> = new Set(['name', 'hypothesis']);

function splitOf(variants: readonly Variant[]): string {
  return variants.map((variant) => `${variant.key}:${variant.weight}`).join(',');
}

/**
 * Which edits a test accepts. Drafts take anything. Running and paused tests
 * take every edit, but changing the split or the primary goal starts a new
 * results period. Finished tests only take a new name or hypothesis.
 */
export function planEdit(experiment: Experiment, update: ResolvedUpdate, now: string): EditPlan {
  const fields = Object.keys(update).filter(
    (field) => update[field as keyof ResolvedUpdate] !== undefined,
  );
  if (experiment.status === 'completed' || experiment.status === 'archived') {
    const blocked = fields.filter((field) => !FINISHED_EDITABLE.has(field));
    if (blocked.length > 0) {
      throw new ApiError(
        409,
        'invalid_status',
        `A ${experiment.status} experiment only accepts a new name or hypothesis`,
      );
    }
  }
  const changes: ExperimentChanges = {
    ...update,
    ...(update.hypothesis !== undefined ? { hypothesis: update.hypothesis || null } : {}),
  };
  const isLaunched = experiment.status === 'running' || experiment.status === 'paused';
  const splitChanged =
    update.variants !== undefined && splitOf(update.variants) !== splitOf(experiment.variants);
  const goalChanged =
    update.primaryGoalId !== undefined && update.primaryGoalId !== experiment.primaryGoalId;
  const startsNewPeriod = isLaunched && (splitChanged || goalChanged);
  return startsNewPeriod
    ? {
        changes: { ...changes, period: experiment.period + 1, periodStartedAt: now },
        startsNewPeriod,
      }
    : { changes, startsNewPeriod };
}
