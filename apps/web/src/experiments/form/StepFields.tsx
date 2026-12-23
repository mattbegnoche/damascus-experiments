import type { ReactElement } from 'react';
import type { Site } from '../../api/schemas';
import { AudienceStep } from './AudienceStep';
import { DetailsStep } from './DetailsStep';
import type { ExperimentDraft } from './experiment-draft';
import { GoalStep } from './GoalStep';
import type { ExperimentForm } from './use-experiment-form';
import { VariantsStep } from './VariantsStep';

interface StepFieldsProps {
  readonly form: ExperimentForm;
  readonly site: Site;
  readonly onChange: (changes: Partial<ExperimentDraft>) => void;
  readonly onNameChange: (name: string) => void;
  /** Left out for a saved test, whose key can't change. */
  readonly onKeyChange?: (key: string) => void;
  /** The test is running or paused, so its code is already on the site. */
  readonly isLive?: boolean;
}

/** The fields of the step an experiment sheet is on. */
export function StepFields({
  form,
  site,
  onChange,
  onNameChange,
  onKeyChange,
  isLive,
}: StepFieldsProps): ReactElement {
  const { draft, errors } = form;
  switch (form.step) {
    case 'details':
      return (
        <DetailsStep
          draft={draft}
          errors={errors}
          onNameChange={onNameChange}
          onKeyChange={onKeyChange}
          onChange={onChange}
        />
      );
    case 'variants':
      return (
        <VariantsStep
          draft={draft}
          errors={errors}
          site={site}
          isLive={isLive}
          onChange={onChange}
        />
      );
    case 'goal':
      return (
        <GoalStep
          draft={draft}
          errors={errors}
          siteId={site.id}
          goalsState={form.goals}
          onChange={onChange}
        />
      );
    case 'audience':
      return (
        <AudienceStep
          draft={draft}
          errors={errors}
          nextRuleId={form.nextRuleId}
          onChange={onChange}
        />
      );
  }
}
