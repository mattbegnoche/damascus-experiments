import type { ExperimentInput, ExperimentUpdate, FindingInput, GoalInput } from '@damascus/core';
import type { QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from './client';
import {
  experimentsQuery,
  findingQuery,
  goalsQuery,
  resultsQuery,
  segment,
  siteFindingsQuery,
} from './queries';
import {
  type Experiment,
  experimentSchema,
  type Finding,
  findingSchema,
  type Goal,
  goalSchema,
} from './schemas';

/** The status changes that need nothing but the experiment, as the Worker names them. */
export type StatusAction = 'launch' | 'pause' | 'resume' | 'archive';

const deletedSchema = z.object({ id: z.string(), deleted: z.literal(true) });

function experimentPath(experimentId: string): string {
  return `/experiments/${segment(experimentId)}`;
}

/** Saves a new test as a draft. */
export function createExperiment(siteId: string, input: ExperimentInput): Promise<Experiment> {
  return apiRequest(`/sites/${segment(siteId)}/experiments`, experimentSchema, {
    method: 'POST',
    body: input,
  });
}

/**
 * Adds a new test at the end of its site's list, where the Worker lists the
 * newest, or replaces it if a refetch already brought it in.
 */
export function addExperiment(queryClient: QueryClient, saved: Experiment): void {
  queryClient.setQueryData(experimentsQuery(saved.siteId).queryKey, (experiments) => {
    if (!experiments) {
      return experiments;
    }
    return experiments.some((experiment) => experiment.id === saved.id)
      ? experiments.map((experiment) => (experiment.id === saved.id ? saved : experiment))
      : [...experiments, saved];
  });
}

/**
 * Changes the fields sent and keeps the rest. A launched test given a new
 * split or primary goal starts a new results period.
 */
export function updateExperiment(
  experimentId: string,
  update: ExperimentUpdate,
): Promise<Experiment> {
  return apiRequest(experimentPath(experimentId), experimentSchema, {
    method: 'PATCH',
    body: update,
  });
}

export function changeStatus(experimentId: string, action: StatusAction): Promise<Experiment> {
  return apiRequest(`${experimentPath(experimentId)}/${action}`, experimentSchema, {
    method: 'POST',
  });
}

/** Ends the test with `variant` showing to everyone, control included. */
export function declareWinner(experimentId: string, variant: string): Promise<Experiment> {
  return apiRequest(`${experimentPath(experimentId)}/winner`, experimentSchema, {
    method: 'POST',
    body: { variant },
  });
}

/** Only drafts can be deleted; the Worker refuses anything that ever launched. */
export async function deleteDraft(experimentId: string): Promise<void> {
  await apiRequest(experimentPath(experimentId), deletedSchema, { method: 'DELETE' });
}

/**
 * Puts a saved experiment into its site's list. A launched test's results are
 * fetched first, so the page shows the change with its numbers rather than a
 * loading state. If they fail to load, the page shows that error itself.
 */
export async function storeExperiment(queryClient: QueryClient, saved: Experiment): Promise<void> {
  if (saved.periodStartedAt !== null) {
    try {
      await queryClient.fetchQuery({ ...resultsQuery(saved.id), staleTime: 0 });
    } catch {
      // The failed query stays in the cache, and the results view reports it with a way to retry.
    }
  }
  queryClient.setQueryData(experimentsQuery(saved.siteId).queryKey, (experiments) =>
    experiments?.map((experiment) => (experiment.id === saved.id ? saved : experiment)),
  );
}

/** Takes a deleted experiment out of its site's list. */
export function forgetExperiment(
  queryClient: QueryClient,
  siteId: string,
  experimentId: string,
): void {
  queryClient.setQueryData(experimentsQuery(siteId).queryKey, (experiments) =>
    experiments?.filter((experiment) => experiment.id !== experimentId),
  );
  queryClient.removeQueries({ queryKey: resultsQuery(experimentId).queryKey });
}

function goalPath(goalId: string): string {
  return `/goals/${segment(goalId)}`;
}

export function createGoal(siteId: string, input: GoalInput): Promise<Goal> {
  return apiRequest(`/sites/${segment(siteId)}/goals`, goalSchema, {
    method: 'POST',
    body: input,
  });
}

/** Replaces the whole goal. Running tests count it the new way from now on. */
export function updateGoal(goalId: string, input: GoalInput): Promise<Goal> {
  return apiRequest(goalPath(goalId), goalSchema, { method: 'PUT', body: input });
}

/** The Worker refuses a goal any experiment measures, archived ones included. */
export async function deleteGoal(goalId: string): Promise<void> {
  await apiRequest(goalPath(goalId), deletedSchema, { method: 'DELETE' });
}

/** Puts a saved goal into its site's list, replacing the old copy or adding it at the end. */
export function storeGoal(queryClient: QueryClient, saved: Goal): void {
  queryClient.setQueryData(goalsQuery(saved.siteId).queryKey, (goals) => {
    if (!goals) {
      return goals;
    }
    return goals.some((goal) => goal.id === saved.id)
      ? goals.map((goal) => (goal.id === saved.id ? saved : goal))
      : [...goals, saved];
  });
}

/** Takes a deleted goal out of its site's list. */
export function forgetGoal(queryClient: QueryClient, siteId: string, goalId: string): void {
  queryClient.setQueryData(goalsQuery(siteId).queryKey, (goals) =>
    goals?.filter((goal) => goal.id !== goalId),
  );
}

/** Replaces what was written about a test. */
export function saveFinding(experimentId: string, input: FindingInput): Promise<Finding> {
  return apiRequest(`${experimentPath(experimentId)}/finding`, findingSchema, {
    method: 'PUT',
    body: input,
  });
}

/** Puts a saved write-up on its test's page and first in its site's list. */
export function storeFinding(queryClient: QueryClient, siteId: string, saved: Finding): void {
  queryClient.setQueryData(findingQuery(saved.experimentId).queryKey, saved);
  queryClient.setQueryData(siteFindingsQuery(siteId).queryKey, (findings) =>
    findings
      ? [saved, ...findings.filter((finding) => finding.experimentId !== saved.experimentId)]
      : findings,
  );
}
