import type { GoalResult, Results } from '../api/schemas';

/** The goal that decides the verdict, else the first one measured. */
export function primaryGoal(results: Results): GoalResult | undefined {
  return results.goals.find((goal) => goal.isPrimary) ?? results.goals[0];
}
