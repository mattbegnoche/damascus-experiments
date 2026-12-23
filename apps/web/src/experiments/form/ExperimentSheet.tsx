import { Button, Dialog } from '@damascus/ui';
import { type FormEvent, type ReactElement, useId, useState } from 'react';
import { ApiError } from '../../api/client';
import type { Site } from '../../api/schemas';
import { asSentence } from '../../format';
import { keyFromName } from '../../keys';
import { platformLabel } from '../../platforms';
import {
  EXPERIMENT_STEPS,
  type ExperimentDraft,
  type ExperimentStep,
  newExperimentDraft,
  STEP_BUTTON_LABELS,
  STEP_LABELS,
} from './experiment-draft';
import { checkStep, validateExperiment } from './experiment-validate';
import { StepFields } from './StepFields';
import { type UnlaunchedDraft, useCreateExperiment } from './use-create-experiment';
import { useExperimentForm } from './use-experiment-form';
import './experiment-sheet.css';

interface ExperimentSheetProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly site: Site;
  /** Fields to start from, such as an idea from a finding. */
  readonly initial?: Partial<ExperimentDraft>;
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
 * a launched test. Render it only while it's open, so each opening starts
 * fresh and nothing asks for goals in the meantime.
 */
export function ExperimentSheet({
  isOpen,
  onClose,
  site,
  initial,
}: ExperimentSheetProps): ReactElement {
  const formId = useId();
  const form = useExperimentForm(site.id, (goalKeys) => startingDraft(goalKeys, initial));
  const { draft, step } = form;
  const [isKeyTyped, setIsKeyTyped] = useState(initial?.key !== undefined);
  const [unlaunched, setUnlaunched] = useState<UnlaunchedDraft | null>(null);
  const { submit, relaunch, open } = useCreateExperiment(site.id, setUnlaunched);
  const index = EXPERIMENT_STEPS.indexOf(step);
  const previous = EXPERIMENT_STEPS[index - 1];
  const following = EXPERIMENT_STEPS[index + 1];

  function change(changes: Partial<ExperimentDraft>): void {
    form.change(changes);
    submit.reset();
  }

  function goTo(next: ExperimentStep): void {
    form.setErrors({});
    const goals = form.goals.goals ?? [];
    const [onlyGoal] = goals;
    if (next === 'goal' && draft.primaryGoal === '' && goals.length === 1 && onlyGoal) {
      change({ primaryGoal: onlyGoal.key });
    }
    form.setStep(next);
  }

  function handleContinue(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    // The last step saves only from its buttons, so Enter never launches a test.
    if (following === undefined) {
      return;
    }
    const stepErrors = checkStep(draft, step);
    if (Object.keys(stepErrors).length > 0) {
      form.setErrors(stepErrors);
      return;
    }
    goTo(following);
  }

  function save(launch: boolean): void {
    const result = validateExperiment(draft);
    if (!result.ok) {
      form.setErrors(result.errors);
      form.setStep(result.step);
      return;
    }
    form.setErrors({});
    submit.mutate(
      { input: result.input, launch },
      {
        onError: (error) => {
          // The only conflict a new test meets is a key another test has.
          if (isKeyConflict(error)) {
            form.setErrors({ key: asSentence(error.message) });
            form.setStep('details');
          }
        },
      },
    );
  }

  const refusal =
    submit.error && !isKeyConflict(submit.error) ? submit.error.message : form.errors.form;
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
          <StepFields
            form={form}
            site={site}
            onChange={change}
            onNameChange={(name) =>
              change(isKeyTyped ? { name } : { name, key: keyFromName(name) })
            }
            onKeyChange={(key) => {
              setIsKeyTyped(true);
              change({ key });
            }}
          />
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
