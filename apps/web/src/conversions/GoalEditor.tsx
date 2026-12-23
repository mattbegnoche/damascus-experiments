import type { GoalInput, GoalType } from '@damascus/core';
import { GOAL_TYPES } from '@damascus/core/schema';
import { Button, Card, SegmentedControl, Select, TextField } from '@damascus/ui';
import { Icon } from '@damascus/ui/icons';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type FormEvent, type ReactElement, useId, useState } from 'react';
import { createGoal, deleteGoal, forgetGoal, storeGoal, updateGoal } from '../api/mutations';
import type { Goal } from '../api/schemas';
import { useApiMutation } from '../api/use-api-mutation';
import { ConfirmDialog } from '../experiments/actions/ConfirmDialog';
import { keyFromName } from '../keys';
import { GoalTypeFields } from './GoalTypeFields';
import {
  type DraftErrors,
  draftFromGoal,
  GOAL_TYPE_DESCRIPTIONS,
  GOAL_TYPE_ICONS,
  GOAL_TYPE_LABELS,
  type GoalCount,
  type GoalDraft,
  validateDraft,
} from './goal-form';

const TILE_ICON_SIZE = 16;
const NAME_MAX_LENGTH = 120;

const COUNT_OPTIONS = [
  { value: 'once', label: 'Once per Visitor' },
  { value: 'every', label: 'Every Time' },
] as const;

interface GoalEditorProps {
  readonly siteId: string;
  readonly platform: string;
  /** Undefined for a goal not saved yet. */
  readonly goal: Goal | undefined;
  /** How many of the site's tests measure the goal. */
  readonly usage: number;
}

function inUseNote(usage: number): string {
  return `${usage} ${usage === 1 ? 'test measures' : 'tests measure'} it, so it can't be deleted.`;
}

function isGoalType(value: string): value is GoalType {
  return (GOAL_TYPES as readonly string[]).includes(value);
}

/** Edits one conversion, or adds one when there is no goal. Saving replaces the whole goal. */
export function GoalEditor({ siteId, platform, goal, usage }: GoalEditorProps): ReactElement {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const headingId = useId();
  const countLabelId = useId();
  const inUseId = useId();
  const [draft, setDraft] = useState<GoalDraft>(() => draftFromGoal(goal));
  const [isKeyTyped, setIsKeyTyped] = useState(false);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [isSaved, setIsSaved] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const isNew = goal === undefined;

  const save = useApiMutation({
    mutationFn: (input: GoalInput) =>
      goal ? updateGoal(goal.id, input) : createGoal(siteId, input),
    onSuccess: async (saved) => {
      storeGoal(queryClient, saved);
      if (isNew) {
        await navigate({
          to: '/sites/$siteId/conversions',
          params: { siteId },
          search: { goal: saved.id },
        });
        return;
      }
      setIsSaved(true);
    },
  });

  const removal = useApiMutation({
    mutationFn: () => (goal ? deleteGoal(goal.id) : Promise.resolve()),
    onSuccess: async () => {
      if (goal) {
        forgetGoal(queryClient, siteId, goal.id);
      }
      await navigate({ to: '/sites/$siteId/conversions', params: { siteId }, search: {} });
    },
  });

  function change(changes: Partial<GoalDraft>): void {
    setDraft((current) => ({ ...current, ...changes }));
    setIsSaved(false);
    save.reset();
  }

  function changeName(name: string): void {
    // A new goal's key follows its name until someone types one.
    change(isNew && !isKeyTyped ? { name, key: keyFromName(name) } : { name });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const result = validateDraft(draft);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    save.mutate(result.input);
  }

  return (
    <Card as="section" aria-labelledby={headingId} className="goal-editor">
      <form className="goal-editor__form" noValidate onSubmit={handleSubmit}>
        <div className="goal-editor__header">
          <span className="goal-tile" aria-hidden="true">
            <Icon name={GOAL_TYPE_ICONS[draft.type]} size={TILE_ICON_SIZE} />
          </span>
          <div className="goal-editor__heading">
            <h2 id={headingId} className="goal-editor__title">
              {goal ? goal.name : 'New Conversion'}
            </h2>
            <p className="goal-editor__description">{GOAL_TYPE_DESCRIPTIONS[draft.type]}</p>
          </div>
        </div>
        <div className="goal-editor__fields">
          <TextField
            label="Name"
            value={draft.name}
            maxLength={NAME_MAX_LENGTH}
            onChange={(event) => changeName(event.target.value)}
            error={errors.name}
          />
          {isNew && (
            <TextField
              label="Key"
              isMonospace
              value={draft.key}
              onChange={(event) => {
                setIsKeyTyped(true);
                change({ key: event.target.value });
              }}
              hint="Your site's code names the conversion by its key. It can't change once saved."
              error={errors.key}
            />
          )}
          <Select
            label="Type"
            value={draft.type}
            onChange={(event) => {
              if (isGoalType(event.target.value)) {
                change({ type: event.target.value });
              }
            }}
          >
            {GOAL_TYPES.map((type) => (
              <option key={type} value={type}>
                {GOAL_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
          <GoalTypeFields draft={draft} errors={errors} platform={platform} onChange={change} />
          <div className="dx-field">
            <span id={countLabelId} className="dx-field__label">
              Count
            </span>
            <SegmentedControl<GoalCount>
              aria-labelledby={countLabelId}
              options={COUNT_OPTIONS}
              value={draft.count}
              onValueChange={(count) => change({ count })}
            />
          </div>
          <TextField
            label="Value"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            placeholder="0"
            value={draft.value}
            onChange={(event) => change({ value: event.target.value })}
            hint="Optional. What one conversion is worth, such as an order's total."
            error={errors.value}
          />
        </div>
        {save.error && (
          <p role="alert" className="app-dialog-error">
            {save.error.message}
          </p>
        )}
        <div className="goal-editor__footer">
          {goal && (
            <Button
              onClick={() => setIsConfirmingDelete(true)}
              disabled={usage > 0}
              aria-describedby={usage > 0 ? inUseId : undefined}
            >
              Delete
            </Button>
          )}
          <p className="goal-editor__note">Changes apply to running tests from now on.</p>
          <span role="status" className="goal-editor__status">
            {isSaved ? 'Saved' : ''}
          </span>
          <Button type="submit" variant="primary" disabled={save.isPending}>
            Save
          </Button>
        </div>
        {goal && usage > 0 && (
          <p id={inUseId} className="goal-editor__in-use">
            {inUseNote(usage)}
          </p>
        )}
      </form>
      {goal && (
        <ConfirmDialog
          isOpen={isConfirmingDelete}
          onClose={() => {
            setIsConfirmingDelete(false);
            removal.reset();
          }}
          copy={{
            title: `Delete “${goal.name}”?`,
            description:
              "Browsers stop counting it, and its counts are deleted. This can't be undone.",
          }}
          confirmLabel="Delete Conversion"
          onConfirm={() => removal.mutate()}
          isPending={removal.isPending}
          error={removal.error?.message ?? null}
        />
      )}
    </Card>
  );
}
