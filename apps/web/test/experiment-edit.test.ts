import { describe, expect, it } from 'vitest';
import type { Experiment } from '../src/api/schemas';
import { addVariant, type ExperimentDraft } from '../src/experiments/form/experiment-draft';
import {
  detailsUpdate,
  draftFromExperiment,
  restartNote,
  restartOf,
  validateEdit,
} from '../src/experiments/form/experiment-edit';
import { COMPLETED, DRAFT, RUNNING } from './support/fixtures';

/** A running test with something in every field the sheet edits. */
const SAVED: Experiment = {
  ...RUNNING,
  hypothesis: 'Times beat a promise.',
  page: { match: 'starts_with', path: '/book', ignoreQuery: false },
  variants: [
    { key: 'a', name: 'Control', weight: 50 },
    { key: 'b', name: 'See open times', weight: 50 },
  ],
  secondaryGoals: ['trial-started', 'blog-read'],
  audience: {
    match: 'any',
    rules: [
      { field: 'device', op: 'any_of', value: ['mobile', 'tablet'] },
      { field: 'query', param: 'plan', op: 'is', value: 'annual' },
      { field: 'hour', op: 'gt', value: 17 },
      { field: 'utm_source', op: 'none_of', value: ['ads', 'partners'] },
      { field: 'referrer', op: 'exists' },
    ],
  },
  traffic: 80,
};

function startOf(experiment: Experiment): ExperimentDraft {
  const draft = draftFromExperiment(experiment);
  if (!draft) {
    throw new Error(`The sheet can't edit ${experiment.id}`);
  }
  return draft;
}

const START = startOf(SAVED);

function edited(fields: Partial<ExperimentDraft>): ExperimentDraft {
  return { ...START, ...fields };
}

function weighed(control: string, variant: string): ExperimentDraft['variants'] {
  const [first, second] = START.variants;
  if (!first || !second) {
    throw new Error('The saved test has two variants');
  }
  return [
    { ...first, weight: control },
    { ...second, weight: variant },
  ];
}

describe('draftFromExperiment', () => {
  it('starts from the saved test, leaving names that are only a variant’s title blank', () => {
    expect(START).toEqual({
      name: 'Homepage A/A check',
      key: 'homepage-aa',
      hypothesis: 'Times beat a promise.',
      page: { match: 'starts_with', path: '/book', ignoreQuery: false },
      variants: [
        { key: 'a', name: '', weight: '50' },
        { key: 'b', name: 'See open times', weight: '50' },
      ],
      primaryGoal: 'view-all-works',
      secondaryGoals: ['trial-started', 'blog-read'],
      audienceMatch: 'any',
      rules: [
        {
          id: 1,
          field: 'device',
          param: '',
          op: 'any_of',
          value: '',
          choices: ['mobile', 'tablet'],
        },
        { id: 2, field: 'query', param: 'plan', op: 'is', value: 'annual', choices: [] },
        { id: 3, field: 'hour', param: '', op: 'gt', value: '17', choices: [] },
        {
          id: 4,
          field: 'utm_source',
          param: '',
          op: 'none_of',
          value: 'ads, partners',
          choices: [],
        },
        { id: 5, field: 'referrer', param: '', op: 'exists', value: '', choices: [] },
      ],
      traffic: '80',
    });
  });

  it('starts a test without an audience or hypothesis with neither', () => {
    const draft = startOf(DRAFT);

    expect(draft.hypothesis).toBe('');
    expect(draft.audienceMatch).toBe('all');
    expect(draft.rules).toEqual([]);
    expect(draft.page).toEqual({ match: 'exact', path: '/', ignoreQuery: true });
  });

  it('gives up on a page rule or an audience this version of the app doesn’t know', () => {
    const newerPage = { ...SAVED, page: { match: 'regex', path: '^/book' } };
    const newerAudience = {
      ...SAVED,
      audience: { match: 'all', rules: [{ field: 'visited_page', op: 'is', value: '/' }] },
    };

    expect(draftFromExperiment(newerPage)).toBeNull();
    expect(draftFromExperiment(newerAudience)).toBeNull();
  });
});

describe('validateEdit', () => {
  it('sends nothing when nothing changed', () => {
    expect(validateEdit(START, START)).toEqual({ ok: true, update: null });
  });

  it('sends only the fields that changed', () => {
    const result = validateEdit(START, edited({ name: 'Booking times', traffic: '50' }));

    expect(result).toEqual({ ok: true, update: { name: 'Booking times', traffic: 50 } });
  });

  it('clears the hypothesis with an empty one, which the Worker stores as none', () => {
    expect(validateEdit(START, edited({ hypothesis: '  ' }))).toEqual({
      ok: true,
      update: { hypothesis: '' },
    });
  });

  it('sends the whole split when one weight changes', () => {
    expect(validateEdit(START, edited({ variants: weighed('70', '30') }))).toEqual({
      ok: true,
      update: {
        variants: [
          { key: 'a', name: 'Control', weight: 70 },
          { key: 'b', name: 'See open times', weight: 30 },
        ],
      },
    });
  });

  it('sees no change in a rule removed and added back, or in goals ticked in another order', () => {
    const readded = START.rules.map((rule) => ({ ...rule, id: rule.id + 10 }));
    const reordered = [...START.secondaryGoals].reverse();

    const result = validateEdit(START, edited({ rules: readded, secondaryGoals: reordered }));

    expect(result).toEqual({ ok: true, update: null });
  });

  it('sends no audience once the last rule goes', () => {
    expect(validateEdit(START, edited({ rules: [] }))).toEqual({
      ok: true,
      update: { audience: null },
    });
  });

  it('says what to fix, and on which step, instead of sending anything', () => {
    expect(validateEdit(START, edited({ name: ' ' }))).toEqual({
      ok: false,
      errors: { name: 'Give the test a name.' },
      step: 'details',
    });
  });
});

describe('restartOf', () => {
  it('starts a launched test’s results over for a new split or primary goal', () => {
    expect(restartOf(SAVED, START, edited({ variants: weighed('60', '40') }))).toEqual({
      split: true,
      goal: false,
    });
    expect(restartOf(SAVED, START, edited({ variants: addVariant(START.variants) }))).toEqual({
      split: true,
      goal: false,
    });
    expect(restartOf(SAVED, START, edited({ primaryGoal: 'trial-started' }))).toEqual({
      split: false,
      goal: true,
    });
  });

  it('keeps the results for a renamed variant, a weight typed another way, or a new audience', () => {
    const [control, variant] = START.variants;
    if (!control || !variant) {
      throw new Error('The saved test has two variants');
    }
    const renamed = edited({
      variants: [
        { ...control, weight: '050' },
        { ...variant, name: 'Show open times' },
      ],
      rules: [],
    });

    expect(restartOf(SAVED, START, renamed)).toEqual({ split: false, goal: false });
  });

  it('never restarts a test that has no results yet', () => {
    const draft = startOf(DRAFT);
    const changes = { variants: addVariant(draft.variants), primaryGoal: 'trial-started' };

    expect(restartOf(DRAFT, draft, { ...draft, ...changes })).toEqual({
      split: false,
      goal: false,
    });
  });
});

describe('restartNote', () => {
  it('says which change starts the results over', () => {
    expect(restartNote({ split: true, goal: false })).toBe(
      'The new split starts the results over from now.',
    );
    expect(restartNote({ split: false, goal: true })).toBe(
      'The new goal starts the results over from now.',
    );
    expect(restartNote({ split: true, goal: true })).toBe(
      'The new split and goal start the results over from now.',
    );
    expect(restartNote({ split: false, goal: false })).toBeNull();
  });
});

describe('detailsUpdate', () => {
  const FINISHED: Experiment = { ...COMPLETED, hypothesis: 'Red stands out.' };

  it('sends a finished test only the name or hypothesis that changed', () => {
    expect(detailsUpdate(FINISHED, { name: ' CTA color ', hypothesis: 'Red stands out. ' })).toBe(
      null,
    );
    expect(detailsUpdate(FINISHED, { name: 'CTA colour', hypothesis: 'Red stands out.' })).toEqual({
      name: 'CTA colour',
    });
    expect(detailsUpdate(FINISHED, { name: 'CTA color', hypothesis: ' ' })).toEqual({
      hypothesis: '',
    });
  });
});
