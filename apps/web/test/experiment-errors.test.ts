import { describe, expect, it } from 'vitest';
import { newRule } from '../src/experiments/form/audience-rules';
import {
  addVariant,
  type ExperimentDraft,
  newExperimentDraft,
  type RuleDraft,
  removeVariant,
} from '../src/experiments/form/experiment-draft';
import { errorsAfterChange } from '../src/experiments/form/experiment-errors';
import {
  ruleParamField,
  ruleValueField,
  variantNameField,
  weightField,
} from '../src/experiments/form/experiment-validate';

const BEFORE: ExperimentDraft = {
  ...newExperimentDraft(['signup', 'trial']),
  name: 'Booking button copy',
  key: 'booking-copy',
};

function changed(fields: Partial<ExperimentDraft>): ExperimentDraft {
  return { ...BEFORE, ...fields };
}

function rule(id: number, fields: Partial<RuleDraft> = {}): RuleDraft {
  return { ...newRule(id), ...fields };
}

describe('errorsAfterChange', () => {
  it('drops the name’s error once the name changes, and keeps the rest', () => {
    const errors = { name: 'Give the test a name.', path: 'Enter a path, such as /pricing.' };

    const after = errorsAfterChange(errors, BEFORE, changed({ name: 'Hero' }));

    expect(after).toEqual({ path: 'Enter a path, such as /pricing.' });
  });

  it('keeps the key’s error, such as the Worker’s conflict, until the key changes', () => {
    const errors = { key: 'This site already has an experiment with that key.' };

    expect(errorsAfterChange(errors, BEFORE, changed({ hypothesis: 'Times win.' }))).toEqual(
      errors,
    );
    expect(errorsAfterChange(errors, BEFORE, changed({ key: 'booking-copy-2' }))).toEqual({});
  });

  it('drops the path’s and the hypothesis’s errors when they change', () => {
    const errors = { path: 'Enter a path, such as /pricing.', hypothesis: 'Too long.' };

    const after = errorsAfterChange(
      errors,
      BEFORE,
      changed({ page: { ...BEFORE.page, path: '/book' }, hypothesis: 'Shorter.' }),
    );

    expect(after).toEqual({});
  });

  it('drops a variant’s errors when its own name or weight changes', () => {
    const errors = {
      [variantNameField('a')]: 'Too long.',
      [variantNameField('b')]: 'Too long.',
      [weightField('b')]: 'Use a whole number from 0 to 100.',
    };
    const [control, variant] = BEFORE.variants;
    if (!control || !variant) {
      throw new Error('A new draft has two variants');
    }

    const renamed = errorsAfterChange(
      errors,
      BEFORE,
      changed({ variants: [control, { ...variant, name: 'Short' }] }),
    );
    const reweighed = errorsAfterChange(
      errors,
      BEFORE,
      changed({ variants: [control, { ...variant, weight: '40' }] }),
    );

    expect(renamed).toEqual({
      [variantNameField('a')]: 'Too long.',
      [weightField('b')]: 'Use a whole number from 0 to 100.',
    });
    expect(reweighed).toEqual({
      [variantNameField('a')]: 'Too long.',
      [variantNameField('b')]: 'Too long.',
    });
  });

  it('drops the split’s error when any weight changes, but not for a new name', () => {
    const errors = { weights: 'The split adds up to 90%. Make it add up to 100%.' };
    const [control, variant] = BEFORE.variants;
    if (!control || !variant) {
      throw new Error('A new draft has two variants');
    }

    expect(
      errorsAfterChange(
        errors,
        BEFORE,
        changed({ variants: [{ ...control, name: 'Old' }, variant] }),
      ),
    ).toEqual(errors);
    expect(
      errorsAfterChange(
        errors,
        BEFORE,
        changed({ variants: [{ ...control, weight: '60' }, variant] }),
      ),
    ).toEqual({});
  });

  it('drops the errors of a variant that’s removed, and the split’s with them', () => {
    const three = changed({ variants: addVariant(BEFORE.variants) });
    const errors = {
      [variantNameField('c')]: 'Too long.',
      weights: 'The split adds up to 90%. Make it add up to 100%.',
    };

    const after = errorsAfterChange(
      errors,
      three,
      changed({ variants: removeVariant(three.variants, 'c') }),
    );

    expect(after).toEqual({});
  });

  it('drops only the errors of the rule that changed, and only the part that did', () => {
    const before = changed({ rules: [rule(1), rule(2, { field: 'query' })] });
    const errors = {
      [ruleValueField(1)]: 'Enter a value.',
      [ruleValueField(2)]: 'Enter a value.',
      [ruleParamField(2)]: 'Name the query parameter.',
    };
    const [first, second] = before.rules;
    if (!first || !second) {
      throw new Error('The draft has two rules');
    }

    const named = errorsAfterChange(
      errors,
      before,
      changed({ rules: [first, { ...second, param: 'plan' }] }),
    );
    const valued = errorsAfterChange(
      errors,
      before,
      changed({ rules: [{ ...first, value: 'acme.com/' }, second] }),
    );

    expect(named).toEqual({
      [ruleValueField(1)]: 'Enter a value.',
      [ruleValueField(2)]: 'Enter a value.',
    });
    expect(valued).toEqual({
      [ruleValueField(2)]: 'Enter a value.',
      [ruleParamField(2)]: 'Name the query parameter.',
    });
  });

  it('drops a rule’s errors when its field or operator changes, or it goes', () => {
    const before = changed({ rules: [rule(1, { field: 'query' }), rule(2)] });
    const errors = {
      [ruleValueField(1)]: 'Enter a value.',
      [ruleParamField(1)]: 'Name the query parameter.',
      [ruleValueField(2)]: 'Enter a value.',
    };
    const [first, second] = before.rules;
    if (!first || !second) {
      throw new Error('The draft has two rules');
    }

    const refielded = errorsAfterChange(
      errors,
      before,
      changed({ rules: [{ ...first, field: 'path' }, second] }),
    );
    const reopped = errorsAfterChange(
      errors,
      before,
      changed({ rules: [first, { ...second, op: 'exists' }] }),
    );
    const removed = errorsAfterChange(errors, before, changed({ rules: [second] }));

    expect(refielded).toEqual({ [ruleValueField(2)]: 'Enter a value.' });
    expect(reopped).toEqual({
      [ruleValueField(1)]: 'Enter a value.',
      [ruleParamField(1)]: 'Name the query parameter.',
    });
    expect(removed).toEqual({ [ruleValueField(2)]: 'Enter a value.' });
  });

  it('drops the goal’s and the traffic’s errors when they change', () => {
    const errors = {
      primaryGoal: 'Choose the goal that decides the winner.',
      traffic: 'Use a whole number from 0 to 100.',
    };

    expect(errorsAfterChange(errors, BEFORE, changed({ primaryGoal: 'signup' }))).toEqual({
      traffic: 'Use a whole number from 0 to 100.',
    });
    expect(errorsAfterChange(errors, BEFORE, changed({ traffic: '50' }))).toEqual({
      primaryGoal: 'Choose the goal that decides the winner.',
    });
  });

  it('drops a refusal it can’t place on a field with any change', () => {
    const errors = { form: 'Use at most 20 rules.' };

    expect(errorsAfterChange(errors, BEFORE, changed({ audienceMatch: 'any' }))).toEqual({});
  });
});
