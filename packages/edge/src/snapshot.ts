import type { GoalDefinition, Manifest, ManifestExperimentSource } from '@damascus/core';
import { buildManifest } from '@damascus/core';
import { listServedExperiments } from './db/experiments';
import { listGoals } from './db/goals';
import type { Goal } from './db/rows';
import { getSite } from './db/sites';

export const SNAPSHOT_VERSION = 1;

/**
 * What the Worker keeps per site in KV: the public manifest plus what event
 * ingestion needs to check and store events without another lookup.
 */
export interface SiteSnapshot {
  readonly version: typeof SNAPSHOT_VERSION;
  readonly manifest: Manifest;
  readonly domain: string;
  /** Experiment key → ID, for the experiments in the manifest. */
  readonly experimentIds: Readonly<Record<string, string>>;
  /** Goal key → ID, for the goals in the manifest. */
  readonly goalIds: Readonly<Record<string, string>>;
  /** Goal key → keys of the running experiments that measure it. */
  readonly measuredBy: Readonly<Record<string, readonly string[]>>;
}

function definitionOf(goal: Goal): GoalDefinition {
  const {
    id: _id,
    siteId: _siteId,
    createdAt: _createdAt,
    updatedAt: _updatedAt,
    ...definition
  } = goal;
  return definition as GoalDefinition;
}

/** Builds a site's snapshot from D1. `now` becomes the manifest's `rev`, so newer copies win. */
export async function buildSnapshot(
  db: D1Database,
  siteId: string,
  now: number = Date.now(),
): Promise<SiteSnapshot | null> {
  const [site, experiments, goals] = await Promise.all([
    getSite(db, siteId),
    listServedExperiments(db, siteId),
    listGoals(db, siteId),
  ]);
  if (!site) {
    return null;
  }
  const goalKeys = new Map(goals.map((goal) => [goal.id, goal.key]));
  const keyOf = (id: string): string => goalKeys.get(id) ?? id;
  const sources: ManifestExperimentSource[] = experiments.map((experiment) => ({
    ...experiment,
    primaryGoal: keyOf(experiment.primaryGoalId),
    secondaryGoals: experiment.secondaryGoalIds.map(keyOf),
  }));
  const manifest = buildManifest(site, sources, goals.map(definitionOf), now);
  const served = new Set(manifest.experiments.map((experiment) => experiment.key));
  const listed = new Set(manifest.goals.map((goal) => goal.key));
  const running = sources.filter((source) => source.status === 'running');
  return {
    version: SNAPSHOT_VERSION,
    manifest,
    domain: site.domain,
    experimentIds: Object.fromEntries(
      experiments.filter((e) => served.has(e.key)).map((e) => [e.key, e.id]),
    ),
    goalIds: Object.fromEntries(
      goals.filter((goal) => listed.has(goal.key)).map((goal) => [goal.key, goal.id]),
    ),
    measuredBy: Object.fromEntries(
      [...listed].map((goalKey) => [
        goalKey,
        running
          .filter(
            (source) => source.primaryGoal === goalKey || source.secondaryGoals.includes(goalKey),
          )
          .map((source) => source.key),
      ]),
    ),
  };
}
