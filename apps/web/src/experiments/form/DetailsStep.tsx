import { TextArea, TextField } from '@damascus/ui';
import type { ReactElement } from 'react';
import { PageRuleField } from '../../forms/PageRuleField';
import type { ExperimentDraft } from './experiment-draft';
import type { ExperimentErrors } from './experiment-validate';

const NAME_MAX_LENGTH = 120;
const HYPOTHESIS_ROWS = 5;

interface DetailsStepProps {
  readonly draft: ExperimentDraft;
  readonly errors: ExperimentErrors;
  readonly onNameChange: (name: string) => void;
  readonly onKeyChange: (key: string) => void;
  readonly onChange: (changes: Partial<ExperimentDraft>) => void;
}

/** Step 1: what the test is called, the key the site's code uses, and where it runs. */
export function DetailsStep({
  draft,
  errors,
  onNameChange,
  onKeyChange,
  onChange,
}: DetailsStepProps): ReactElement {
  return (
    <div className="experiment-sheet__columns">
      <div className="experiment-sheet__column">
        <TextField
          label="Name"
          value={draft.name}
          maxLength={NAME_MAX_LENGTH}
          data-autofocus
          onChange={(event) => onNameChange(event.target.value)}
          error={errors.name}
        />
        <TextField
          label="Key"
          isMonospace
          value={draft.key}
          onChange={(event) => onKeyChange(event.target.value)}
          hint="Your site’s code names the test by its key. It can’t change once saved."
          error={errors.key}
        />
        <PageRuleField
          label="Page"
          placeholder="/pricing"
          page={draft.page}
          error={errors.path}
          onChange={(page) => onChange({ page })}
        />
      </div>
      <div className="experiment-sheet__column">
        <TextArea
          label="Hypothesis"
          rows={HYPOTHESIS_ROWS}
          value={draft.hypothesis}
          onChange={(event) => onChange({ hypothesis: event.target.value })}
          hint="Optional. What you expect to happen, and why. It shows with the test’s findings."
          error={errors.hypothesis}
        />
      </div>
    </div>
  );
}
