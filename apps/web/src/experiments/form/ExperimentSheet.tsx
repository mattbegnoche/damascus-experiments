import { Button, Dialog } from '@damascus/ui';
import { useQuery } from '@tanstack/react-query';
import { type FormEvent, type ReactElement, useId, useRef, useState } from 'react';
import { ApiError } from '../../api/client';
import { goalsQuery } from '../../api/queries';
import type { Site } from '../../api/schemas';
import { keyFromName } from '../../keys';
import { platformLabel } from '../../platforms';
import { AudienceStep } from './AudienceStep';
import { DetailsStep } from './DetailsStep';
import {
  EXPERIMENT_STEPS,
  type ExperimentDraft,
  type ExperimentStep,
  newExperimentDraft,
  STEP_BUTTON_LABELS,
  STEP_LABELS,
} from './experiment-draft';
import { errorsAfterChange } from './experiment-errors';
import { checkStep, type ExperimentErrors, validateExperiment } from './experiment-validate';
import { GoalStep } from './GoalStep';
import { type UnlaunchedDraft, useCreateExperiment } from './use-create-experiment';
import { VariantsStep } from './VariantsStep';
import './experiment-sheet.css';

interface ExperimentSheetProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly site: Site;
  /** Fields to start from, such as an idea from a finding. */
  readonly initial?: Partial<ExperimentDraft>;
}

function sentence(message: string): string {
  return /[.!?]$/.test(message) ? message : `${message}.`;
}

function isKeyConflict(error: Error | null): boolean {
  return error instanceof ApiError && error.code === 'conflict';
}

function startingDraft(goalKeys: readonly string[], initial?: Partial<ExperimentDraft>) {
  const base = { ...newExperimentDraft(goalKeys), ...initial };
  return initial?.key === undefined ? { ...base, key: keyFromName(base.name) } : base;
}

/**
 * New Experiment: four steps, as the canvas draws them, ending in a draft or
 * a launched test. Give it a new `key` for each opening so it starts fresh.
 */
export function ExperimentSheet({
  isOpen,
  onClose,
  site,
  initial,
}: ExperimentSheetProps): ReactElement {
  const formId = useId();
  // A goal made in the tab Add Conversion opens shows up on coming back here.
  const goals = useQuery({ ...goalsQuery(site.id), refetchOnWindowFocus: 'always' });
  const [draft, setDraft] = useState<ExperimentDraft>(() =>
    startingDraft(goals.data?.map((goal) => goal.key) ?? [], initial),
  );
  const [isKeyTyped, setIsKeyTyped] = useState(initial?.key !== undefined);
  const [step, setStep] = useState<ExperimentStep>('details');
  const [errors, setErrors] = useState<ExperimentErrors>({});
  const [unlaunched, setUnlaunched] = useState<UnlaunchedDraft | null>(null);
  const ruleIds = useRef(0);
  const { submit, relaunch, open } = useCreateExperiment(site.id, setUnlaunched);
  const index = EXPERIMENT_STEPS.indexOf(step);
  const previous = EXPERIMENT_STEPS[index - 1];
  const following = EXPERIMENT_STEPS[index + 1];

  function change(changes: Partial<ExperimentDraft>): void {
    const next = { ...draft, ...changes };
    setDraft(next);
    setErrors((current) => errorsAfterChange(current, draft, next));
    submit.reset();
  }

  function goTo(next: ExperimentStep): void {
    setErrors({});
    const [onlyGoal] = goals.data ?? [];
    if (next === 'goal' && draft.primaryGoal === '' && goals.data?.length === 1 && onlyGoal) {
      change({ primaryGoal: onlyGoal.key });
    }
    setStep(next);
  }

  function handleContinue(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    // The last step saves only from its buttons, so Enter never launches a test.
    if (following === undefined) {
      return;
    }
    const stepErrors = checkStep(draft, step);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    goTo(following);
  }

  function save(launch: boolean): void {
    const result = validateExperiment(draft);
    if (!result.ok) {
      setErrors(result.errors);
      setStep(result.step);
      return;
    }
    setErrors({});
    submit.mutate(
      { input: result.input, launch },
      {
        onError: (error) => {
          // The only conflict a new test meets is a key another test has.
          if (isKeyConflict(error)) {
            setErrors({ key: sentence(error.message) });
            setStep('details');
          }
        },
      },
    );
  }

  function renderStep(): ReactElement {
    switch (step) {
      case 'details':
        return (
          <DetailsStep
            draft={draft}
            errors={errors}
            onNameChange={(name) =>
              change(isKeyTyped ? { name } : { name, key: keyFromName(name) })
            }
            onKeyChange={(key) => {
              setIsKeyTyped(true);
              change({ key });
            }}
            onChange={change}
          />
        );
      case 'variants':
        return <VariantsStep draft={draft} errors={errors} site={site} onChange={change} />;
      case 'goal':
        return (
          <GoalStep
            draft={draft}
            errors={errors}
            siteId={site.id}
            goalsState={{
              goals: goals.data,
              isError: goals.isError,
              retry: () => void goals.refetch(),
            }}
            onChange={change}
          />
        );
      case 'audience':
        return (
          <AudienceStep
            draft={draft}
            errors={errors}
            nextRuleId={() => {
              ruleIds.current += 1;
              return ruleIds.current;
            }}
            onChange={change}
          />
        );
    }
  }

  const refusal = submit.error && !isKeyConflict(submit.error) ? submit.error.message : errors.form;
  // The install step names the platform its code is for, as the canvas does.
  const stepText = [
    `Step ${index + 1} of ${EXPERIMENT_STEPS.length}`,
    STEP_LABELS[step],
    ...(step === 'variants' ? [platformLabel(site.platform)] : []),
  ].join(' · ');
  const title = (
    <>
      New Experiment <span className="experiment-sheet__step">{stepText}</span>
    </>
  );

  const actions = unlaunched ? (
    <>
      <Button className="experiment-sheet__cancel" onClick={onClose}>
        Close
      </Button>
      <Button onClick={() => void open(unlaunched.experiment)}>Open Draft</Button>
      <Button
        variant="primary"
        icon="play"
        onClick={() => relaunch.mutate(unlaunched.experiment)}
        disabled={relaunch.isPending}
      >
        Try Again
      </Button>
    </>
  ) : (
    <>
      <Button className="experiment-sheet__cancel" onClick={onClose}>
        Cancel
      </Button>
      {following === undefined && (
        <p className="experiment-sheet__footnote">
          A launched test starts right away. You can pause it at any time.
        </p>
      )}
      {previous !== undefined && <Button onClick={() => goTo(previous)}>Back</Button>}
      {following === undefined ? (
        <>
          <Button onClick={() => save(false)} disabled={submit.isPending}>
            Save Draft
          </Button>
          <Button
            variant="primary"
            icon="play"
            onClick={() => save(true)}
            disabled={submit.isPending}
          >
            Launch Experiment
          </Button>
        </>
      ) : (
        <Button type="submit" form={formId} variant="primary">
          {`Continue to ${STEP_BUTTON_LABELS[following]}`}
        </Button>
      )}
    </>
  );

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      layout="sheet"
      className="experiment-sheet"
      title={title}
      actions={actions}
    >
      <ol className="experiment-steps" aria-label="Steps">
        {EXPERIMENT_STEPS.map((candidate, position) => (
          <li
            key={candidate}
            className="experiment-steps__step"
            data-reached={position <= index ? 'true' : undefined}
            aria-current={candidate === step ? 'step' : undefined}
          >
            <span className="dx-visually-hidden">{STEP_LABELS[candidate]}</span>
          </li>
        ))}
      </ol>
      {unlaunched ? (
        <p role="alert" className="experiment-sheet__unlaunched">
          {`Saved “${unlaunched.experiment.name}” as a draft, but it didn’t launch. ${relaunch.error?.message ?? unlaunched.reason}`}
        </p>
      ) : (
        <form id={formId} className="experiment-sheet__form" noValidate onSubmit={handleContinue}>
          {renderStep()}
          {refusal && (
            <p role="alert" className="app-dialog-error">
              {refusal}
            </p>
          )}
        </form>
      )}
    </Dialog>
  );
}
