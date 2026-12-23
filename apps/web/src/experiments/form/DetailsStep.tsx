import { TextArea, TextField } from '@damascus/ui';
import type { ReactElement } from 'react';
import { PageRuleField } from '../../forms/PageRuleField';
import type { ExperimentDraft } from './experiment-draft';
import type { ExperimentErrors } from './experiment-validate';

const NAME_MAX_LENGTH = 120;
const HYPOTHESIS_ROWS = 5;

interface TextProps {
  readonly value: string;
  readonly error: string | undefined;
  readonly onChange: (value: string) => void;
}

/** What the test is called. It takes the focus when its form opens. */
export function NameField({ value, error, onChange }: TextProps): ReactElement {
  return (
    <TextField
      label="Name"
      value={value}
      maxLength={NAME_MAX_LENGTH}
      data-autofocus
      onChange={(event) => onChange(event.target.value)}
      error={error}
    />
  );
}

export function HypothesisField({ value, error, onChange }: TextProps): ReactElement {
  return (
    <TextArea
      label="Hypothesis"
      rows={HYPOTHESIS_ROWS}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      hint="Optional. What you expect to happen, and why. It shows with the test’s findings."
      error={error}
    />
  );
}

interface DetailsStepProps {
  readonly draft: ExperimentDraft;
  readonly errors: ExperimentErrors;
  readonly onNameChange: (name: string) => void;
  /** Left out for a saved test, whose key shows but can't change. */
  readonly onKeyChange?: (key: string) => void;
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
        <NameField value={draft.name} error={errors.name} onChange={onNameChange} />
        <TextField
          label="Key"
          isMonospace
          value={draft.key}
          readOnly={onKeyChange === undefined}
          onChange={(event) => onKeyChange?.(event.target.value)}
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
        <HypothesisField
          value={draft.hypothesis}
          error={errors.hypothesis}
          onChange={(hypothesis) => onChange({ hypothesis })}
        />
      </div>
    </div>
  );
}
