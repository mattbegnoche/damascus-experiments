import type { Analysis, GoalResult, Results, VariantResult, Verdict } from '../../src/api/schemas';

type VariantFields = Partial<VariantResult> & Pick<VariantResult, 'key'>;

export function variantResult(fields: VariantFields): VariantResult {
  return {
    visitors: 1000,
    conversions: 50,
    rate: 0.05,
    uplift: null,
    chanceToBeatControl: null,
    chanceToBeBest: null,
    ...fields,
  };
}

export const CONTROL_RESULT = variantResult({ key: 'a' });
export const VARIANT_B_RESULT = variantResult({
  key: 'b',
  conversions: 60,
  rate: 0.06,
  uplift: 0.2,
  chanceToBeatControl: 0.84,
});

interface AnalysisFields {
  readonly variants?: readonly VariantResult[];
  readonly verdict?: Partial<Verdict>;
  readonly srm?: Analysis['srm'];
}

/** Two variants, day 2, B ahead at 84%: still waiting on the minimums. */
export function analysis(fields: AnalysisFields = {}): Analysis {
  return {
    variants: [...(fields.variants ?? [CONTROL_RESULT, VARIANT_B_RESULT])],
    srm: fields.srm ?? { mismatch: false, shares: [0.5, 0.5] },
    verdict: {
      status: 'waiting',
      leader: 'b',
      chance: 0.84,
      conditions: { chance: false, days: false, conversions: false },
      days: 2,
      minConversions: 50,
      daysRemaining: 9,
      ...fields.verdict,
    },
  };
}

export function goalResult(fields: Partial<GoalResult> & Pick<GoalResult, 'key'>): GoalResult {
  return { name: fields.key, isPrimary: false, analysis: analysis(), ...fields };
}

export function results(experimentId: string, goals: readonly GoalResult[]): Results {
  return {
    experiment: { id: experimentId, period: 1, periodStartedAt: '2026-12-22T18:28:23.548Z' },
    goals: [...goals],
  };
}
