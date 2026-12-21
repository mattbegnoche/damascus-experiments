import type { Interval } from './bayes';
import { chanceToBeatControl, chanceToBeBest, upliftInterval } from './bayes';
import type { SrmResult } from './srm';
import { srm } from './srm';
import type { DateInput, VariantCounts, Verdict } from './verdict';
import { verdict } from './verdict';

export interface AnalyzeVariant extends VariantCounts {
  readonly weight: number;
}

export interface AnalyzeInput {
  /** Control first. */
  readonly variants: readonly AnalyzeVariant[];
  readonly startedAt: DateInput;
  readonly now?: DateInput;
}

export interface VariantResult {
  readonly key: string;
  readonly weight: number;
  readonly visitors: number;
  readonly conversions: number;
  /** Null until the variant has visitors. */
  readonly rate: number | null;
  /** Observed rate over control's, minus one. Null for control, or while control's rate is 0. */
  readonly uplift: number | null;
  readonly upliftInterval: Interval | null;
  readonly chanceToBeatControl: number | null;
  /** Only for tests with three or more variants. */
  readonly chanceToBeBest: number | null;
}

export interface Analysis {
  readonly variants: readonly VariantResult[];
  readonly srm: SrmResult;
  readonly verdict: Verdict;
}

function rateOf({ visitors, conversions }: VariantCounts): number | null {
  return visitors > 0 ? Math.min(conversions, visitors) / visitors : null;
}

/** Everything the results view shows: per-variant numbers, sample ratio health and the verdict. */
export function analyze(input: AnalyzeInput): Analysis {
  const [control] = input.variants;
  const controlRate = control ? rateOf(control) : null;
  const best = input.variants.length >= 3 ? chanceToBeBest(input.variants) : null;
  const variants = input.variants.map((variant, index): VariantResult => {
    const rate = rateOf(variant);
    const isControl = index === 0 || !control;
    return {
      key: variant.key,
      weight: variant.weight,
      visitors: variant.visitors,
      conversions: variant.conversions,
      rate,
      uplift: isControl || !controlRate || rate === null ? null : rate / controlRate - 1,
      upliftInterval: isControl ? null : upliftInterval(control, variant),
      chanceToBeatControl: isControl ? null : chanceToBeatControl(control, variant),
      chanceToBeBest: best ? (best[index] ?? null) : null,
    };
  });
  return {
    variants,
    srm: srm(
      input.variants.map((variant) => variant.visitors),
      input.variants.map((variant) => variant.weight),
    ),
    verdict: verdict(input),
  };
}
