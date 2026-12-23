import type { ExperimentUpdate } from '@damascus/core';
import { Button, Dialog, SegmentedControl } from '@damascus/ui';
import { Icon } from '@damascus/ui/icons';
import { type FormEvent, type ReactElement, useId, useState } from 'react';
import { updateExperiment } from '../../api/mutations';
import type { Experiment, Site } from '../../api/schemas';
import { useSaveExperiment } from '../../api/use-api-mutation';
import { EXPERIMENT_STEPS, type ExperimentDraft, STEP_BUTTON_LABELS } from './experiment-draft';
import {
  draftFromExperiment,
  isLive,
  restartNote,
  restartOf,
  validateEdit,
} from './experiment-edit';
import { StepFields } from './StepFields';
import { useExperimentForm } from './use-experiment-form';
import './experiment-sheet.css';

const WARNING_ICON_SIZE = 14;
const SECTIONS = EXPERIMENT_STEPS.map((step) => ({ value: step, label: STEP_BUTTON_LABELS[step] }));

interface EditExperimentSheetProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly site: Site;
  /** The saved test. The sheet starts from it each time it mounts. */
  readonly experiment: Experiment;
}

interface EditFormProps extends EditExperimentSheetProps {
  readonly start: ExperimentDraft;
}

/**
 * Edit Experiment: the New Experiment sheet's fields for a draft or a
 * launched test, in sections to move between freely. Saving sends only what
 * changed. Render it only while it's open, so it starts from the saved test.
 */
export function EditExperimentSheet(props: EditExperimentSheetProps): ReactElement {
  const [start] = useState(() => draftFromExperiment(props.experiment));
  if (start === null) {
    return (
      <Dialog
        isOpen={props.isOpen}
        onClose={props.onClose}
        layout="sheet"
        title="Edit Experiment"
        description="This test uses settings this version of the app doesn’t know. Reload the page to get the newest version."
        actions={<Button onClick={props.onClose}>Close</Button>}
      />
    );
  }
  return <EditForm {...props} start={start} />;
}

function EditForm({ isOpen, onClose, site, experiment, start }: EditFormProps): ReactElement {
  const formId = useId();
  const form = useExperimentForm(site.id, () => start);
  const submit = useSaveExperiment(
    (update: ExperimentUpdate) => updateExperiment(experiment.id, update),
    onClose,
  );
  const note = restartNote(restartOf(experiment, form.start, form.draft));

  function change(changes: Partial<ExperimentDraft>): void {
    form.change(changes);
    submit.reset();
  }

  function handleSave(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const result = validateEdit(form.start, form.draft);
    if (!result.ok) {
      form.setErrors(result.errors);
      form.setStep(result.step);
      return;
    }
    form.setErrors({});
    if (result.update === null) {
      onClose();
      return;
    }
    submit.mutate(result.update);
  }

  const refusal = submit.error?.message ?? form.errors.form;
  const title = (
    <>
      Edit Experiment <span className="experiment-sheet__step">{experiment.name}</span>
    </>
  );

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      layout="sheet"
      className="experiment-sheet"
      title={title}
      actions={
        <>
          <Button className="experiment-sheet__cancel" onClick={onClose}>
            Cancel
          </Button>
          {note && (
            <p className="experiment-sheet__footnote" data-tone="warning">
              <Icon name="warning" size={WARNING_ICON_SIZE} />
              {note}
            </p>
          )}
          <Button type="submit" form={formId} variant="primary" disabled={submit.isPending}>
            Save Changes
          </Button>
        </>
      }
    >
      <SegmentedControl
        aria-label="Sections"
        options={SECTIONS}
        value={form.step}
        onValueChange={form.setStep}
        className="experiment-sheet__sections"
      />
      <form id={formId} className="experiment-sheet__form" noValidate onSubmit={handleSave}>
        <StepFields
          form={form}
          site={site}
          onChange={change}
          onNameChange={(name) => change({ name })}
          isLive={isLive(experiment)}
        />
        {refusal && (
          <p role="alert" className="app-dialog-error">
            {refusal}
          </p>
        )}
      </form>
    </Dialog>
  );
}
