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

/** A variant at 0% gets no visitors this period, so it sits out the comparison. Control never does. */
function isCompared(variant: AnalyzeVariant, index: number): boolean {
  return index === 0 || variant.weight > 0;
}

/** Everything the results view shows: per-variant numbers, sample ratio health and the verdict. */
export function analyze(input: AnalyzeInput): Analysis {
  const [control] = input.variants;
  const controlRate = control ? rateOf(control) : null;
  const compared = input.variants.filter(isCompared);
  const best = compared.length >= 3 ? chanceToBeBest(compared) : [];
  const bestByKey = new Map(best.map((chance, index) => [compared[index]?.key, chance]));
  const variants = input.variants.map((variant, index): VariantResult => {
    const rate = rateOf(variant);
    const isControl = index === 0 || !control;
    const isChallenger = !isControl && isCompared(variant, index);
    return {
      key: variant.key,
      weight: variant.weight,
      visitors: variant.visitors,
      conversions: variant.conversions,
      rate,
      uplift: isControl || !controlRate || rate === null ? null : rate / controlRate - 1,
      upliftInterval: isChallenger ? upliftInterval(control, variant) : null,
      chanceToBeatControl: isChallenger ? chanceToBeatControl(control, variant) : null,
      chanceToBeBest: bestByKey.get(variant.key) ?? null,
    };
  });
  return {
    variants,
    srm: srm(
      input.variants.map((variant) => variant.visitors),
      input.variants.map((variant) => variant.weight),
    ),
    verdict: verdict({ ...input, variants: compared }),
  };
}
