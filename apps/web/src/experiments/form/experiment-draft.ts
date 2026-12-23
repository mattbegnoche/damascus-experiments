import type { PageMatch, RuleField, RuleOp } from '@damascus/core';
import { MAX_VARIANTS, MIN_VARIANTS } from '@damascus/core/schema';

/** The New Experiment sheet's steps, in order. */
export const EXPERIMENT_STEPS = ['details', 'variants', 'goal', 'audience'] as const;
export type ExperimentStep = (typeof EXPERIMENT_STEPS)[number];

export const STEP_LABELS: Readonly<Record<ExperimentStep, string>> = {
  details: 'Details',
  variants: 'Variants & Install',
  goal: 'Goal',
  audience: 'Audience & Launch',
};

/** Each step's word on the button that goes to it, as in "Continue to Audience". */
export const STEP_BUTTON_LABELS: Readonly<Record<ExperimentStep, string>> = {
  details: 'Details',
  variants: 'Variants',
  goal: 'Goal',
  audience: 'Audience',
};

/** A variant as the form holds it. A blank name means its title, such as "Variant B". */
export interface VariantDraft {
  readonly key: string;
  readonly name: string;
  /** Its share of the test's visitors, as typed. */
  readonly weight: string;
}

/** One audience rule as the form holds it, whatever its operator needs. */
export interface RuleDraft {
  /** Tells rules apart in the form; never sent. */
  readonly id: number;
  readonly field: RuleField;
  /** The query parameter, for a rule on one. */
  readonly param: string;
  readonly op: RuleOp;
  /** Typed text: one value, a number, or values separated by commas. */
  readonly value: string;
  /** The values ticked for a list on a field with set choices, such as Screen Size. */
  readonly choices: readonly string[];
}

/** A test as the New Experiment sheet holds it, numbers as typed. */
export interface ExperimentDraft {
  readonly name: string;
  readonly key: string;
  readonly hypothesis: string;
  readonly page: PageMatch;
  readonly variants: readonly VariantDraft[];
  /** The key of the goal that decides the winner; empty until one is chosen. */
  readonly primaryGoal: string;
  readonly secondaryGoals: readonly string[];
  readonly audienceMatch: 'all' | 'any';
  readonly rules: readonly RuleDraft[];
  /** The share of matching visitors in the test, as typed. */
  readonly traffic: string;
}

const TOTAL_WEIGHT = 100;
const VARIANT_LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const CONTROL_TITLE = 'Control';

/** Where a new test runs until someone says otherwise: the home page. */
const HOME_PAGE: PageMatch = { match: 'exact', path: '/', ignoreQuery: true };

/** 100 split into `count` whole numbers, the extra going to the first variants. */
export function evenWeights(count: number): number[] {
  const share = Math.floor(TOTAL_WEIGHT / count);
  const extra = TOTAL_WEIGHT - share * count;
  return Array.from({ length: count }, (_, index) => share + (index < extra ? 1 : 0));
}

function withEvenWeights(variants: readonly VariantDraft[]): VariantDraft[] {
  const weights = evenWeights(variants.length);
  return variants.map((variant, index) => ({ ...variant, weight: String(weights[index]) }));
}

/** An even A/B test on the home page, for every visitor. A site's only goal is picked for it. */
export function newExperimentDraft(goalKeys: readonly string[]): ExperimentDraft {
  return {
    name: '',
    key: '',
    hypothesis: '',
    page: HOME_PAGE,
    variants: withEvenWeights([
      { key: 'a', name: '', weight: '' },
      { key: 'b', name: '', weight: '' },
    ]),
    primaryGoal: goalKeys.length === 1 ? (goalKeys[0] ?? '') : '',
    secondaryGoals: [],
    audienceMatch: 'all',
    rules: [],
    traffic: String(TOTAL_WEIGHT),
  };
}

/** "Control" for the first variant, then "Variant B" and so on by key, as the results name them. */
export function variantTitle(key: string, index: number): string {
  return index === 0 ? CONTROL_TITLE : `Variant ${key.toUpperCase()}`;
}

export function canAddVariant(variants: readonly VariantDraft[]): boolean {
  return variants.length < MAX_VARIANTS;
}

/** Control stays, and a test keeps at least two variants. */
export function canRemoveVariant(variants: readonly VariantDraft[], key: string): boolean {
  return variants.length > MIN_VARIANTS && variants.findIndex((v) => v.key === key) > 0;
}

/**
 * Adds a variant under the first letter not taken and splits the traffic
 * evenly again. Letters never move, since the site's code names variants by them.
 */
export function addVariant(variants: readonly VariantDraft[]): readonly VariantDraft[] {
  const taken = new Set(variants.map((variant) => variant.key));
  const key = [...VARIANT_LETTERS].find((letter) => !taken.has(letter));
  if (!canAddVariant(variants) || key === undefined) {
    return variants;
  }
  return withEvenWeights([...variants, { key, name: '', weight: '' }]);
}

/** Removes a variant and splits the traffic evenly again. */
export function removeVariant(
  variants: readonly VariantDraft[],
  key: string,
): readonly VariantDraft[] {
  if (!canRemoveVariant(variants, key)) {
    return variants;
  }
  return withEvenWeights(variants.filter((variant) => variant.key !== key));
}
