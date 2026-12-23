import { describe, expect, it } from 'vitest';
import { newRule } from '../src/experiments/form/audience-rules';
import {
  type ExperimentDraft,
  newExperimentDraft,
  type RuleDraft,
} from '../src/experiments/form/experiment-draft';
import {
  checkStep,
  ruleParamField,
  ruleValueField,
  stepOf,
  validateExperiment,
  variantNameField,
  weightField,
} from '../src/experiments/form/experiment-validate';

const FILLED: ExperimentDraft = {
  ...newExperimentDraft(['signup', 'trial']),
  name: 'Booking button copy',
  key: 'booking-copy',
  page: { match: 'starts_with', path: '/book', ignoreQuery: true },
  primaryGoal: 'signup',
};

function draft(fields: Partial<ExperimentDraft>): ExperimentDraft {
  return { ...FILLED, ...fields };
}

function rule(fields: Partial<RuleDraft>): RuleDraft {
  return { ...newRule(1), ...fields };
}

describe('validateExperiment', () => {
  it('turns a filled-in draft into what the Worker takes', () => {
    expect(validateExperiment(FILLED)).toEqual({
      ok: true,
      input: {
        key: 'booking-copy',
        name: 'Booking button copy',
        type: 'ab',
        page: { match: 'starts_with', path: '/book', ignoreQuery: true },
        variants: [
          { key: 'a', name: 'Control', weight: 50 },
          { key: 'b', name: 'Variant B', weight: 50 },
        ],
        primaryGoal: 'signup',
        secondaryGoals: [],
        audience: null,
        traffic: 100,
      },
    });
  });

  it('sends the hypothesis, the variants’ own names, other goals and the audience', () => {
    const result = validateExperiment(
      draft({
        hypothesis: '  Visitors book more when they see times.  ',
        variants: [
          { key: 'a', name: 'Book an appointment', weight: '60' },
          { key: 'b', name: ' See open times ', weight: '40' },
        ],
        secondaryGoals: ['trial'],
        audienceMatch: 'any',
        rules: [rule({ field: 'device', op: 'any_of', choices: ['desktop', 'tablet'] })],
        traffic: '25',
      }),
    );
    expect(result).toMatchObject({
      ok: true,
      input: {
        hypothesis: 'Visitors book more when they see times.',
        variants: [
          { key: 'a', name: 'Book an appointment', weight: 60 },
          { key: 'b', name: 'See open times', weight: 40 },
        ],
        secondaryGoals: ['trial'],
        audience: {
          match: 'any',
          rules: [{ field: 'device', op: 'any_of', value: ['desktop', 'tablet'] }],
        },
        traffic: 25,
      },
    });
  });

  it('says what to fix, starting with the first step that needs it', () => {
    const result = validateExperiment(draft({ name: ' ', primaryGoal: '' }));
    expect(result).toEqual({
      ok: false,
      step: 'details',
      errors: {
        name: 'Give the test a name.',
        primaryGoal: 'Choose the goal that decides the winner.',
      },
    });
  });
});

describe('checkStep', () => {
  it('asks for a name, a key and a path', () => {
    expect(checkStep(draft({ name: '', key: '' }), 'details')).toEqual({
      name: 'Give the test a name.',
      key: 'Give the test a key.',
    });
    expect(checkStep(draft({ key: 'Booking Copy' }), 'details')).toEqual({
      key: 'Use lowercase letters, digits and dashes, starting with a letter or digit.',
    });
    expect(
      checkStep(draft({ page: { match: 'exact', path: ' ', ignoreQuery: true } }), 'details'),
    ).toEqual({ path: 'Enter a path, such as /pricing.' });
    expect(
      checkStep(draft({ page: { match: 'all', path: '', ignoreQuery: true } }), 'details'),
    ).toEqual({});
  });

  it('keeps names, hypotheses and paths within the Worker’s limits', () => {
    expect(
      checkStep(
        draft({
          name: 'n'.repeat(121),
          hypothesis: 'h'.repeat(2001),
          page: { match: 'exact', path: `/${'p'.repeat(512)}`, ignoreQuery: true },
        }),
        'details',
      ),
    ).toEqual({
      name: 'Use at most 120 characters.',
      hypothesis: 'Use at most 2,000 characters.',
      path: 'Use at most 512 characters.',
    });
    expect(
      checkStep(
        draft({
          variants: [
            { key: 'a', name: '', weight: '50' },
            { key: 'b', name: 'b'.repeat(121), weight: '50' },
          ],
        }),
        'variants',
      ),
    ).toEqual({ [variantNameField('b')]: 'Use at most 120 characters.' });
  });

  it('asks for the goal that decides the winner', () => {
    expect(checkStep(draft({ primaryGoal: '' }), 'goal')).toEqual({
      primaryGoal: 'Choose the goal that decides the winner.',
    });
    expect(checkStep(FILLED, 'goal')).toEqual({});
  });

  it('checks the split and the share of visitors in the test', () => {
    expect(
      checkStep(
        draft({
          variants: [
            { key: 'a', name: '', weight: '50' },
            { key: 'b', name: '', weight: '40' },
          ],
        }),
        'audience',
      ),
    ).toEqual({ weights: 'The split adds up to 90%. Make it add up to 100%.' });
    expect(
      checkStep(
        draft({
          variants: [
            { key: 'a', name: '', weight: '50.5' },
            { key: 'b', name: '', weight: '49.5' },
          ],
          traffic: '101',
        }),
        'audience',
      ),
    ).toEqual({
      [weightField('a')]: 'Use a whole number from 0 to 100.',
      [weightField('b')]: 'Use a whole number from 0 to 100.',
      traffic: 'Use a whole number from 0 to 100.',
    });
  });

  it('checks each rule for what its operator needs', () => {
    const rules = [
      rule({ id: 1, field: 'query', op: 'is', value: 'annual' }),
      rule({ id: 2, field: 'utm_source', op: 'is', value: ' ' }),
      rule({ id: 3, field: 'device', op: 'any_of', choices: [] }),
      rule({ id: 4, field: 'hour', op: 'lt', value: 'noon' }),
      rule({ id: 5, field: 'utm_term', op: 'none_of', value: ', ,' }),
      rule({ id: 6, field: 'referrer', op: 'is', value: 'r'.repeat(513) }),
      rule({ id: 7, field: 'gclid', op: 'exists' }),
    ];
    expect(checkStep(draft({ rules }), 'audience')).toEqual({
      [ruleParamField(1)]: 'Name the query parameter.',
      [ruleValueField(2)]: 'Enter a value.',
      [ruleValueField(3)]: 'Choose at least one.',
      [ruleValueField(4)]: 'Enter a number.',
      [ruleValueField(5)]: 'Enter at least one value.',
      [ruleValueField(6)]: 'Use at most 512 characters.',
    });
  });
});

describe('stepOf', () => {
  it('finds the step that shows each field', () => {
    expect(stepOf('name')).toBe('details');
    expect(stepOf('path')).toBe('details');
    expect(stepOf(variantNameField('c'))).toBe('variants');
    expect(stepOf('primaryGoal')).toBe('goal');
    expect(stepOf(weightField('a'))).toBe('audience');
    expect(stepOf(ruleValueField(3))).toBe('audience');
    expect(stepOf('form')).toBe('audience');
  });
});
