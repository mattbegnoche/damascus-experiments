import type { FindingInput } from '@damascus/core';
import { Button, Dialog, TextArea, TextField } from '@damascus/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type FormEvent, type ReactElement, useId, useState } from 'react';
import { saveFinding, storeFinding } from '../api/mutations';
import type { Finding } from '../api/schemas';
import { useApiMutation } from '../api/use-api-mutation';
import { isBlankFinding } from './finding-copy';
import {
  draftFromFinding,
  type FindingDraft,
  type FindingErrors,
  type FindingField,
  validateFindingDraft,
} from './finding-form';

const LEARNED_ROWS = 4;
const NEXT_ROWS = 3;

interface EditFindingDialogProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly siteId: string;
  /** The saved finding. The sheet starts from it each time it mounts. */
  readonly finding: Finding;
  /** The field that takes the focus when the sheet opens. */
  readonly focusField: FindingField;
}

/** Writes or rewrites what a test taught. Saving replaces the whole write-up. */
export function EditFindingDialog({
  isOpen,
  onClose,
  siteId,
  finding,
  focusField,
}: EditFindingDialogProps): ReactElement {
  const formId = useId();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<FindingDraft>(() => draftFromFinding(finding));
  const [errors, setErrors] = useState<FindingErrors>({});
  const save = useApiMutation({
    mutationFn: (input: FindingInput) => saveFinding(finding.experimentId, input),
    onSuccess: (saved) => {
      storeFinding(queryClient, siteId, saved);
      onClose();
    },
  });

  function change(changes: Partial<FindingDraft>): void {
    setDraft((current) => ({ ...current, ...changes }));
    save.reset();
  }

  function autofocus(field: FindingField): { 'data-autofocus'?: true } {
    return field === focusField ? { 'data-autofocus': true } : {};
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const result = validateFindingDraft(draft);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    save.mutate(result.input);
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      layout="sheet"
      title={isBlankFinding(finding) ? 'Write the Finding' : 'Edit the Finding'}
      description="Say what the test showed and what to try next. The numbers come from its results."
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form={formId} disabled={save.isPending}>
            Save Finding
          </Button>
        </>
      }
    >
      <form id={formId} className="finding-form" noValidate onSubmit={handleSubmit}>
        <TextField
          label="Headline"
          value={draft.headline}
          onChange={(event) => change({ headline: event.target.value })}
          hint="The finding in one sentence."
          error={errors.headline}
          {...autofocus('headline')}
        />
        <TextArea
          label="What We Learned"
          rows={LEARNED_ROWS}
          value={draft.learned}
          onChange={(event) => change({ learned: event.target.value })}
          hint="One point per line."
          error={errors.learned}
          {...autofocus('learned')}
        />
        <TextArea
          label="Test Next"
          rows={NEXT_ROWS}
          value={draft.next}
          onChange={(event) => change({ next: event.target.value })}
          hint="One idea per line."
          error={errors.next}
          {...autofocus('next')}
        />
        <TextField
          label="Tags"
          value={draft.tags}
          onChange={(event) => change({ tags: event.target.value })}
          hint="Separate tags with commas. Tests that share a tag show up as related findings."
          error={errors.tags}
          {...autofocus('tags')}
        />
      </form>
      {save.isError && (
        <p role="alert" className="app-dialog-error">
          {save.error.message}
        </p>
      )}
    </Dialog>
  );
}
