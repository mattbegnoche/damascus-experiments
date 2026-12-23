import type { Context } from 'hono';
import { getExperiment } from '../../db/experiments';
import { getGoal, listGoals } from '../../db/goals';
import type { Experiment, Goal, Site } from '../../db/rows';
import { getSite } from '../../db/sites';
import { ApiError, notFound } from '../../errors';
import type { AppEnv } from '../../types';
import { idParam } from '../../validate';

export async function requireSite(c: Context<AppEnv>, param = 'siteId'): Promise<Site> {
  const site = await getSite(c.env.DB, idParam(c, param, 'site'));
  if (!site) {
    throw notFound('Site');
  }
  return site;
}

export async function requireGoal(c: Context<AppEnv>): Promise<Goal> {
  const goal = await getGoal(c.env.DB, idParam(c, 'id', 'goal'));
  if (!goal) {
    throw notFound('Goal');
  }
  return goal;
}

export async function requireExperiment(c: Context<AppEnv>): Promise<Experiment> {
  const experiment = await getExperiment(c.env.DB, idParam(c, 'id', 'experiment'));
  if (!experiment) {
    throw notFound('Experiment');
  }
  return experiment;
}

export interface ResolvedGoals {
  readonly primaryGoalId?: string;
  readonly secondaryGoalIds?: readonly string[];
}

/** Turns goal keys from the API into goal IDs on the same site. */
export async function resolveGoalKeys(
  db: D1Database,
  siteId: string,
  primaryGoal: string | undefined,
  secondaryGoals: readonly string[] | undefined,
): Promise<ResolvedGoals> {
  if (primaryGoal === undefined && secondaryGoals === undefined) {
    return {};
  }
  const ids = new Map((await listGoals(db, siteId)).map((goal) => [goal.key, goal.id]));
  const issues = [
    ...(primaryGoal !== undefined && !ids.has(primaryGoal)
      ? [{ path: 'primaryGoal', message: `No goal "${primaryGoal}" on this site` }]
      : []),
    ...(secondaryGoals ?? []).flatMap((key, index) =>
      ids.has(key)
        ? []
        : [{ path: `secondaryGoals.${index}`, message: `No goal "${key}" on this site` }],
    ),
  ];
  if (issues.length > 0) {
    throw new ApiError(
      400,
      'invalid_input',
      'Create the goals before using them in an experiment',
      issues,
    );
  }
  return {
    ...(primaryGoal !== undefined ? { primaryGoalId: ids.get(primaryGoal) } : {}),
    ...(secondaryGoals !== undefined
      ? { secondaryGoalIds: secondaryGoals.flatMap((key) => ids.get(key) ?? []) }
      : {}),
  };
}
