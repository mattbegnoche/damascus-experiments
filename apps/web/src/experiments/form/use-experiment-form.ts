import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { goalsQuery } from '../../api/queries';
import type { ExperimentDraft, ExperimentStep } from './experiment-draft';
import { errorsAfterChange } from './experiment-errors';
import type { ExperimentErrors } from './experiment-validate';
import type { GoalsState } from './GoalStep';

/** What an experiment sheet keeps while it's open. */
export interface ExperimentForm {
  /** Where the sheet started, to tell what changed. */
  readonly start: ExperimentDraft;
  readonly draft: ExperimentDraft;
  readonly errors: ExperimentErrors;
  readonly step: ExperimentStep;
  readonly goals: GoalsState;
  /** Takes in a change and drops the errors it touched. */
  readonly change: (changes: Partial<ExperimentDraft>) => void;
  readonly setErrors: (errors: ExperimentErrors) => void;
  readonly setStep: (step: ExperimentStep) => void;
  /** An ID for a new audience rule that no rule in the draft has. */
  readonly nextRuleId: () => number;
}

/**
 * The draft, its step and what to fix, for the New and Edit Experiment
 * sheets. `makeStart` runs once, with the goals already loaded, if any. The
 * goals load again whenever the window comes back into focus, so a goal made
 * in the tab Add Conversion opens shows up on coming back.
 */
export function useExperimentForm(
  siteId: string,
  makeStart: (goalKeys: readonly string[]) => ExperimentDraft,
): ExperimentForm {
  const goals = useQuery({ ...goalsQuery(siteId), refetchOnWindowFocus: 'always' });
  const [start] = useState(() => makeStart(goals.data?.map((goal) => goal.key) ?? []));
  const [draft, setDraft] = useState(start);
  const [errors, setErrors] = useState<ExperimentErrors>({});
  const [step, setStep] = useState<ExperimentStep>('details');
  const lastRuleId = useRef(Math.max(0, ...start.rules.map((rule) => rule.id)));

  function change(changes: Partial<ExperimentDraft>): void {
    const next = { ...draft, ...changes };
    setDraft(next);
    setErrors((current) => errorsAfterChange(current, draft, next));
  }

  function nextRuleId(): number {
    lastRuleId.current += 1;
    return lastRuleId.current;
  }

  return {
    start,
    draft,
    errors,
    step,
    goals: { goals: goals.data, isError: goals.isError, retry: () => void goals.refetch() },
    change,
    setErrors,
    setStep,
    nextRuleId,
  };
}
