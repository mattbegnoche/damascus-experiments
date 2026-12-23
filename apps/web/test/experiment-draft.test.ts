import { describe, expect, it } from 'vitest';
import {
  addVariant,
  canAddVariant,
  canRemoveVariant,
  evenWeights,
  newExperimentDraft,
  removeVariant,
  type VariantDraft,
  variantTitle,
} from '../src/experiments/form/experiment-draft';

function variants(...keys: string[]): VariantDraft[] {
  return keys.map((key) => ({ key, name: '', weight: '0' }));
}

describe('newExperimentDraft', () => {
  it('starts as an even A/B test on the home page, for every visitor', () => {
    const draft = newExperimentDraft(['signup', 'trial']);
    expect(draft).toEqual({
      name: '',
      key: '',
      hypothesis: '',
      page: { match: 'exact', path: '/', ignoreQuery: true },
      variants: [
        { key: 'a', name: '', weight: '50' },
        { key: 'b', name: '', weight: '50' },
      ],
      primaryGoal: '',
      secondaryGoals: [],
      audienceMatch: 'all',
      rules: [],
      traffic: '100',
    });
  });

  it('picks the goal when the site has only one', () => {
    expect(newExperimentDraft(['signup']).primaryGoal).toBe('signup');
    expect(newExperimentDraft([]).primaryGoal).toBe('');
  });
});

describe('evenWeights', () => {
  it('splits 100 into whole numbers, the extra going to the first variants', () => {
    expect(evenWeights(2)).toEqual([50, 50]);
    expect(evenWeights(3)).toEqual([34, 33, 33]);
    expect(evenWeights(8)).toEqual([13, 13, 13, 13, 12, 12, 12, 12]);
  });
});

describe('variantTitle', () => {
  it('names control first, then each variant by its letter', () => {
    expect(variantTitle('a', 0)).toBe('Control');
    expect(variantTitle('b', 1)).toBe('Variant B');
    expect(variantTitle('d', 2)).toBe('Variant D');
  });
});

describe('addVariant and removeVariant', () => {
  it('adds the next free letter and splits the traffic evenly again', () => {
    const added = addVariant(newExperimentDraft([]).variants);
    expect(added).toEqual([
      { key: 'a', name: '', weight: '34' },
      { key: 'b', name: '', weight: '33' },
      { key: 'c', name: '', weight: '33' },
    ]);
  });

  it('keeps the letters of the variants that stay', () => {
    const removed = removeVariant(variants('a', 'b', 'c'), 'b');
    expect(removed).toEqual([
      { key: 'a', name: '', weight: '50' },
      { key: 'c', name: '', weight: '50' },
    ]);
    expect(addVariant(removed).map((variant) => variant.key)).toEqual(['a', 'c', 'b']);
  });

  it('allows two to eight variants, and never removes control', () => {
    const eight = variants('a', 'b', 'c', 'd', 'e', 'f', 'g', 'h');
    expect(canAddVariant(eight)).toBe(false);
    expect(addVariant(eight)).toBe(eight);
    expect(canAddVariant(variants('a', 'b'))).toBe(true);

    expect(canRemoveVariant(variants('a', 'b'), 'b')).toBe(false);
    expect(canRemoveVariant(variants('a', 'b', 'c'), 'a')).toBe(false);
    expect(canRemoveVariant(variants('a', 'b', 'c'), 'c')).toBe(true);
    const two = variants('a', 'b');
    expect(removeVariant(two, 'b')).toBe(two);
  });
});
