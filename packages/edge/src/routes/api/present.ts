import { listGoals } from '../../db/goals';
import type { Experiment } from '../../db/rows';

export type PresentedExperiment = Omit<Experiment, 'primaryGoalId' | 'secondaryGoalIds'> & {
  readonly primaryGoal: string;
  readonly secondaryGoals: readonly string[];
};

/** Experiments as the API shows them: goals by key, the way they are given. */
export async function presentExperiments(
  db: D1Database,
  siteId: string,
  experiments: readonly Experiment[],
): Promise<PresentedExperiment[]> {
  const keys = new Map((await listGoals(db, siteId)).map((goal) => [goal.id, goal.key]));
  return experiments.map(({ primaryGoalId, secondaryGoalIds, ...experiment }) => ({
    ...experiment,
    primaryGoal: keys.get(primaryGoalId) ?? primaryGoalId,
    secondaryGoals: secondaryGoalIds.map((id) => keys.get(id) ?? id),
  }));
}

export async function presentExperiment(
  db: D1Database,
  experiment: Experiment,
): Promise<PresentedExperiment> {
  const [presented] = await presentExperiments(db, experiment.siteId, [experiment]);
  if (!presented) {
    throw new Error('Presenting an experiment returned nothing');
  }
  return presented;
}
