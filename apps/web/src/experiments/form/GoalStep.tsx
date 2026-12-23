import { Button, Checkbox, Select } from '@damascus/ui';
import { Icon } from '@damascus/ui/icons';
import { Link } from '@tanstack/react-router';
import { type ReactElement, type ReactNode, useId } from 'react';
import type { Goal } from '../../api/schemas';
import {
  GOAL_TYPE_DESCRIPTIONS,
  GOAL_TYPE_ICONS,
  GOAL_TYPE_LABELS,
} from '../../conversions/goal-form';
import type { ExperimentDraft } from './experiment-draft';
import type { ExperimentErrors } from './experiment-validate';

const GOAL_ICON_SIZE = 16;

/** The site's goals as the step gets them: loading, failed, or loaded. */
export interface GoalsState {
  readonly goals: readonly Goal[] | undefined;
  readonly isError: boolean;
  readonly retry: () => void;
}

interface GoalStepProps {
  readonly draft: ExperimentDraft;
  readonly errors: ExperimentErrors;
  readonly siteId: string;
  readonly goalsState: GoalsState;
  readonly onChange: (changes: Partial<ExperimentDraft>) => void;
}

/** Opens the Conversions page in a new tab, so the test being set up stays here. */
function ConversionsLink({ siteId, label }: { readonly siteId: string; readonly label: string }) {
  return (
    <Link
      to="/sites/$siteId/conversions"
      params={{ siteId }}
      search={{ goal: 'new' }}
      target="_blank"
      rel="noopener"
      className="dx-button experiment-sheet__link-button"
      data-variant="neutral"
    >
      <Icon name="plus" size={GOAL_ICON_SIZE} />
      {label}
    </Link>
  );
}

interface GoalsNoticeProps {
  readonly error: string | undefined;
  readonly children: ReactNode;
}

/** What the step says while it has no goals to choose from, with the step's error under it. */
function GoalsNotice({ error, children }: GoalsNoticeProps): ReactElement {
  return (
    <div className="experiment-sheet__notice">
      {children}
      {error && (
        <p role="alert" className="dx-field__error">
          {error}
        </p>
      )}
    </div>
  );
}

function GoalCard({ goal }: { readonly goal: Goal }): ReactElement {
  return (
    <div className="info-card">
      <Icon name={GOAL_TYPE_ICONS[goal.type]} size={GOAL_ICON_SIZE} className="info-card__icon" />
      <div className="info-card__text">
        <span className="info-card__title">{goal.name}</span>
        <span className="info-card__detail">
          {`${GOAL_TYPE_LABELS[goal.type]} · ${goal.count === 'once' ? 'once per visitor' : 'every time'}`}
        </span>
        <span className="info-card__detail">{GOAL_TYPE_DESCRIPTIONS[goal.type]}</span>
      </div>
    </div>
  );
}

/** Step 3: the goal that decides the winner, and any others to measure beside it. */
export function GoalStep({
  draft,
  errors,
  siteId,
  goalsState,
  onChange,
}: GoalStepProps): ReactElement {
  const othersLabelId = useId();
  const { goals, isError, retry } = goalsState;

  if (goals === undefined) {
    return (
      <GoalsNotice error={errors.primaryGoal}>
        {isError ? (
          <>
            <p role="alert" className="experiment-sheet__note">
              Couldn’t load the site’s goals.
            </p>
            <Button onClick={retry}>Try Again</Button>
          </>
        ) : (
          <p className="experiment-sheet__note">Loading the site’s goals…</p>
        )}
      </GoalsNotice>
    );
  }

  if (goals.length === 0) {
    return (
      <GoalsNotice error={errors.primaryGoal}>
        <p className="experiment-sheet__note">
          Tests need something to count, such as a click, a form submit or a page view. Add a
          conversion first. It opens in a new tab; come back here once it’s saved.
        </p>
        <ConversionsLink siteId={siteId} label="Add Conversion" />
      </GoalsNotice>
    );
  }

  const chosen = goals.find((goal) => goal.key === draft.primaryGoal);
  const others = goals.filter((goal) => goal.key !== draft.primaryGoal);

  function toggleOther(key: string, isChecked: boolean): void {
    onChange({
      secondaryGoals: isChecked
        ? [...draft.secondaryGoals, key]
        : draft.secondaryGoals.filter((other) => other !== key),
    });
  }

  return (
    <div className="experiment-sheet__columns">
      <div className="experiment-sheet__column">
        <Select
          label="Goal"
          value={draft.primaryGoal}
          onChange={(event) =>
            onChange({
              primaryGoal: event.target.value,
              secondaryGoals: draft.secondaryGoals.filter((key) => key !== event.target.value),
            })
          }
          hint="The goal that decides the winner."
          error={errors.primaryGoal}
        >
          <option value="">Choose a goal</option>
          {goals.map((goal) => (
            <option key={goal.id} value={goal.key}>
              {goal.name}
            </option>
          ))}
        </Select>
        {others.length > 0 && (
          <fieldset className="experiment-sheet__group" aria-labelledby={othersLabelId}>
            <legend id={othersLabelId} className="experiment-sheet__label">
              Also Measure
            </legend>
            {others.map((goal) => (
              <Checkbox
                key={goal.id}
                label={goal.name}
                checked={draft.secondaryGoals.includes(goal.key)}
                onChange={(event) => toggleOther(goal.key, event.target.checked)}
              />
            ))}
            <p className="experiment-sheet__note">
              The results show these too, but they don’t decide the winner.
            </p>
          </fieldset>
        )}
      </div>
      <div className="experiment-sheet__column">
        {chosen ? (
          <GoalCard goal={chosen} />
        ) : (
          <p className="experiment-sheet__note">
            Choose the one thing this change should move, such as sign-ups or bookings.
          </p>
        )}
        <ConversionsLink siteId={siteId} label="New Conversion" />
      </div>
    </div>
  );
}
