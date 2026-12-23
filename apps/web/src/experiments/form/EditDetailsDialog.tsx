import type { ExperimentUpdate } from '@damascus/core';
import { Button, Dialog } from '@damascus/ui';
import { type FormEvent, type ReactElement, useId, useState } from 'react';
import { updateExperiment } from '../../api/mutations';
import type { Experiment } from '../../api/schemas';
import { useSaveExperiment } from '../../api/use-api-mutation';
import { HypothesisField, NameField } from './DetailsStep';
import { detailsUpdate } from './experiment-edit';
import {
  checkNameAndHypothesis,
  type ExperimentErrors,
  type NameAndHypothesis,
} from './experiment-validate';

interface EditDetailsDialogProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** A completed or archived test. The dialog starts from it each time it mounts. */
  readonly experiment: Experiment;
}

/** The errors left once a change touches some fields. */
function withoutFields(errors: ExperimentErrors, changes: object): ExperimentErrors {
  return Object.fromEntries(Object.entries(errors).filter(([field]) => !(field in changes)));
}

/**
 * Edits what a finished test is called and what it set out to show. Its
 * page, variants and goals stay as they ran, so its results keep meaning
 * what they meant.
 */
export function EditDetailsDialog({
  isOpen,
  onClose,
  experiment,
}: EditDetailsDialogProps): ReactElement {
  const formId = useId();
  const [fields, setFields] = useState<NameAndHypothesis>({
    name: experiment.name,
    hypothesis: experiment.hypothesis ?? '',
  });
  const [errors, setErrors] = useState<ExperimentErrors>({});
  const submit = useSaveExperiment(
    (update: ExperimentUpdate) => updateExperiment(experiment.id, update),
    onClose,
  );

  function change(changes: Partial<NameAndHypothesis>): void {
    setFields((current) => ({ ...current, ...changes }));
    setErrors((current) => withoutFields(current, changes));
    submit.reset();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const found = checkNameAndHypothesis(fields);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    const update = detailsUpdate(experiment, fields);
    if (update === null) {
      onClose();
      return;
    }
    submit.mutate(update);
  }

  const subject = experiment.status === 'archived' ? 'An archived test' : 'A completed test';
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      layout="sheet"
      title="Edit Test"
      description={`${subject} keeps its page, variants and goals. You can still change its name and hypothesis.`}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" disabled={submit.isPending}>
            Save Changes
          </Button>
        </>
      }
    >
      <form id={formId} className="app-dialog-form" noValidate onSubmit={handleSubmit}>
        <NameField value={fields.name} error={errors.name} onChange={(name) => change({ name })} />
        <HypothesisField
          value={fields.hypothesis}
          error={errors.hypothesis}
          onChange={(hypothesis) => change({ hypothesis })}
        />
        {submit.error && (
          <p role="alert" className="app-dialog-error">
            {submit.error.message}
          </p>
        )}
      </form>
    </Dialog>
  );
}
