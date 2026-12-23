import { Button, Select, SplitBar, seriesColor, TextField } from '@damascus/ui';
import { type ReactElement, useId } from 'react';
import { newRule } from './audience-rules';
import {
  type ExperimentDraft,
  evenWeights,
  type RuleDraft,
  variantTitle,
} from './experiment-draft';
import { type ExperimentErrors, weightField } from './experiment-validate';
import { RuleRow } from './RuleRow';

const PERCENT_MAX = 100;

interface AudienceStepProps {
  readonly draft: ExperimentDraft;
  readonly errors: ExperimentErrors;
  /** A new rule's ID, never used before in this form. */
  readonly nextRuleId: () => number;
  readonly onChange: (changes: Partial<ExperimentDraft>) => void;
}

/** A share as typed, for the slider and the split bar: anything unreadable counts as 0. */
function share(typed: string): number {
  const value = Number(typed);
  return Number.isFinite(value) ? Math.min(Math.max(value, 0), PERCENT_MAX) : 0;
}

interface RulesProps {
  readonly draft: ExperimentDraft;
  readonly errors: ExperimentErrors;
  readonly nextRuleId: () => number;
  readonly onChange: (changes: Partial<ExperimentDraft>) => void;
}

/** Who can be in the test: every visitor on its page, or only those the rules let in. */
function Rules({ draft, errors, nextRuleId, onChange }: RulesProps): ReactElement {
  function changeRule(changed: RuleDraft): void {
    onChange({ rules: draft.rules.map((rule) => (rule.id === changed.id ? changed : rule)) });
  }

  return (
    <div className="experiment-sheet__column">
      <div className="experiment-sheet__label">Audience</div>
      {draft.rules.length > 1 && (
        <div className="rule-match">
          <span>Run this test if</span>
          <Select
            label="Conditions to Match"
            isLabelHidden
            value={draft.audienceMatch}
            onChange={(event) =>
              onChange({ audienceMatch: event.target.value === 'any' ? 'any' : 'all' })
            }
          >
            <option value="all">all</option>
            <option value="any">any</option>
          </Select>
          <span>of these conditions are true</span>
        </div>
      )}
      {draft.rules.length > 0 && (
        <ul className="rule-list">
          {draft.rules.map((rule, index) => (
            <RuleRow
              key={rule.id}
              rule={rule}
              index={index}
              errors={errors}
              onChange={changeRule}
              onRemove={() =>
                onChange({ rules: draft.rules.filter((other) => other.id !== rule.id) })
              }
            />
          ))}
        </ul>
      )}
      <div className="rule-add">
        <Button
          icon="plus"
          onClick={() => onChange({ rules: [...draft.rules, newRule(nextRuleId())] })}
        >
          Add Rule
        </Button>
        <p className="experiment-sheet__note">
          {draft.rules.length === 0
            ? 'Everyone on the test’s page can be in it. Rules narrow that down before a variant is picked.'
            : 'Rules check the visitor before a variant is picked.'}
        </p>
      </div>
    </div>
  );
}

interface TrafficProps {
  readonly draft: ExperimentDraft;
  readonly errors: ExperimentErrors;
  readonly onChange: (changes: Partial<ExperimentDraft>) => void;
}

/** How many matching visitors join the test, and how they split between the variants. */
function Traffic({ draft, errors, onChange }: TrafficProps): ReactElement {
  const sliderId = useId();
  const splitLabelId = useId();
  const titled = draft.variants.map((variant, index) => ({
    ...variant,
    title: variantTitle(variant.key, index),
    color: seriesColor(index),
  }));

  function reweigh(key: string, weight: string): void {
    onChange({
      variants: draft.variants.map((variant) =>
        variant.key === key ? { ...variant, weight } : variant,
      ),
    });
  }

  function splitEvenly(): void {
    const weights = evenWeights(draft.variants.length);
    onChange({
      variants: draft.variants.map((variant, index) => ({
        ...variant,
        weight: String(weights[index]),
      })),
    });
  }

  return (
    <div className="experiment-sheet__column">
      <section className="traffic-card" aria-label="Traffic">
        <div className="experiment-sheet__label">Traffic</div>
        <div className="traffic-card__row">
          <label htmlFor={sliderId}>Visitors in the Test</label>
          <output htmlFor={sliderId} className="traffic-card__value">
            {`${share(draft.traffic)}%`}
          </output>
        </div>
        <input
          id={sliderId}
          type="range"
          min={0}
          max={PERCENT_MAX}
          step={1}
          value={share(draft.traffic)}
          onChange={(event) => onChange({ traffic: event.target.value })}
          className="traffic-card__slider"
        />
        <p className="experiment-sheet__note">
          The share of matching visitors who join. The rest see control and aren’t counted.
        </p>
        {errors.traffic && <p className="dx-field__error">{errors.traffic}</p>}
      </section>
      <fieldset className="traffic-card" aria-labelledby={splitLabelId}>
        <legend id={splitLabelId} className="experiment-sheet__label">
          Split
        </legend>
        <SplitBar
          segments={titled.map((variant) => ({
            key: variant.key,
            label: variant.title,
            share: share(variant.weight),
            color: variant.color,
          }))}
        />
        <div className="split-fields">
          {titled.map((variant) => (
            <TextField
              key={variant.key}
              label={variant.title}
              type="number"
              inputMode="numeric"
              min={0}
              max={PERCENT_MAX}
              step={1}
              value={variant.weight}
              onChange={(event) => reweigh(variant.key, event.target.value)}
              error={errors[weightField(variant.key)]}
              className="split-fields__field"
            />
          ))}
        </div>
        {errors.weights && <p className="dx-field__error">{errors.weights}</p>}
        <Button variant="plain" onClick={splitEvenly} className="split-fields__even">
          Split Evenly
        </Button>
      </fieldset>
    </div>
  );
}

/** Step 4: who the test is for, how much traffic it gets, and launching it. */
export function AudienceStep({
  draft,
  errors,
  nextRuleId,
  onChange,
}: AudienceStepProps): ReactElement {
  return (
    <div className="experiment-sheet__columns" data-layout="wide-start">
      <Rules draft={draft} errors={errors} nextRuleId={nextRuleId} onChange={onChange} />
      <Traffic draft={draft} errors={errors} onChange={onChange} />
    </div>
  );
}
