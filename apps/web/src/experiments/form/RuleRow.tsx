import type { RuleField, RuleOp } from '@damascus/core';
import { RULE_FIELDS, RULE_OPS } from '@damascus/core/schema';
import { Button, Checkbox, Select, TextField } from '@damascus/ui';
import { type ReactElement, useId } from 'react';
import {
  changeRuleField,
  changeRuleOp,
  fieldSpec,
  isListOp,
  isPresenceOp,
  OP_LABELS,
  opsFor,
  RULE_FIELD_SPECS,
  RULE_GROUPS,
  type RuleFieldSpec,
} from './audience-rules';
import type { RuleDraft } from './experiment-draft';
import { type ExperimentErrors, ruleParamField, ruleValueField } from './experiment-validate';

const PARAM_MAX_LENGTH = 64;

function isRuleField(value: string): value is RuleField {
  return (RULE_FIELDS as readonly string[]).includes(value);
}

function isRuleOp(value: string): value is RuleOp {
  return (RULE_OPS as readonly string[]).includes(value);
}

interface RuleValueProps {
  readonly rule: RuleDraft;
  readonly spec: RuleFieldSpec;
  readonly error: string | undefined;
  readonly onChange: (rule: RuleDraft) => void;
}

/** What the rule compares with, in the control its field and operator call for. */
function RuleValue({ rule, spec, error, onChange }: RuleValueProps): ReactElement | null {
  const errorId = useId();
  if (isPresenceOp(rule.op)) {
    return null;
  }
  if (spec.kind === 'choice' && isListOp(rule.op)) {
    return (
      <div className="rule-row__value">
        <fieldset
          aria-label="Values"
          aria-describedby={error ? errorId : undefined}
          className="rule-row__choices"
        >
          {spec.choices.map((choice) => (
            <Checkbox
              key={choice.value}
              label={choice.label}
              checked={rule.choices.includes(choice.value)}
              onChange={(event) =>
                onChange({
                  ...rule,
                  choices: event.target.checked
                    ? [...rule.choices, choice.value]
                    : rule.choices.filter((value) => value !== choice.value),
                })
              }
            />
          ))}
        </fieldset>
        {error && (
          <p id={errorId} className="dx-field__error">
            {error}
          </p>
        )}
      </div>
    );
  }
  if (spec.kind === 'choice') {
    return (
      <Select
        label="Value"
        isLabelHidden
        value={rule.value}
        onChange={(event) => onChange({ ...rule, value: event.target.value })}
        error={error}
        className="rule-row__value"
      >
        <option value="">Choose…</option>
        {spec.choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </Select>
    );
  }
  const isList = isListOp(rule.op);
  return (
    <TextField
      label="Value"
      isLabelHidden
      type={spec.kind === 'number' ? 'number' : 'text'}
      isMonospace={spec.kind === 'text'}
      placeholder={isList && spec.placeholder ? `${spec.placeholder}, …` : spec.placeholder}
      value={rule.value}
      onChange={(event) => onChange({ ...rule, value: event.target.value })}
      hint={isList ? 'Separate values with commas.' : undefined}
      error={error}
      className="rule-row__value"
    />
  );
}

interface RuleRowProps {
  readonly rule: RuleDraft;
  readonly index: number;
  readonly errors: ExperimentErrors;
  readonly onChange: (rule: RuleDraft) => void;
  readonly onRemove: () => void;
}

/** One audience rule: a field, how it compares, and what with. */
export function RuleRow({ rule, index, errors, onChange, onRemove }: RuleRowProps): ReactElement {
  const spec = fieldSpec(rule.field);
  return (
    <li className="rule-row">
      <fieldset className="rule-row__fields" aria-label={`Rule ${index + 1}`}>
        <Select
          label="Field"
          isLabelHidden
          value={rule.field}
          onChange={(event) => {
            if (isRuleField(event.target.value)) {
              onChange(changeRuleField(rule, event.target.value));
            }
          }}
          className="rule-row__field"
        >
          {RULE_GROUPS.map((group) => (
            <optgroup key={group} label={group}>
              {RULE_FIELD_SPECS.filter((candidate) => candidate.group === group).map(
                (candidate) => (
                  <option key={candidate.field} value={candidate.field}>
                    {candidate.label}
                  </option>
                ),
              )}
            </optgroup>
          ))}
        </Select>
        {rule.field === 'query' && (
          <TextField
            label="Parameter"
            isLabelHidden
            isMonospace
            placeholder="plan"
            maxLength={PARAM_MAX_LENGTH}
            value={rule.param}
            onChange={(event) => onChange({ ...rule, param: event.target.value })}
            error={errors[ruleParamField(rule.id)]}
            className="rule-row__param"
          />
        )}
        <Select
          label="Operator"
          isLabelHidden
          value={rule.op}
          onChange={(event) => {
            if (isRuleOp(event.target.value)) {
              onChange(changeRuleOp(rule, event.target.value));
            }
          }}
          className="rule-row__op"
        >
          {opsFor(rule.field).map((op) => (
            <option key={op} value={op}>
              {OP_LABELS[op]}
            </option>
          ))}
        </Select>
        <RuleValue
          rule={rule}
          spec={spec}
          error={errors[ruleValueField(rule.id)]}
          onChange={onChange}
        />
        <Button
          variant="plain"
          icon="trash"
          aria-label="Remove Rule"
          className="rule-row__remove"
          onClick={onRemove}
        />
      </fieldset>
    </li>
  );
}
