import { chiSquareSurvival } from './special';

/** Plan 09: warn when the split is off by more than chance. */
export const SRM_P_THRESHOLD = 0.001;
/** The chi-square approximation needs about this many expected visitors per variant. */
const MIN_EXPECTED = 5;

export interface SrmResult {
  readonly chiSquare: number;
  readonly pValue: number;
  readonly mismatch: boolean;
  /** Each variant's observed share of visitors. */
  readonly shares: readonly number[];
}

/** Sample ratio mismatch: a chi-square goodness-of-fit test of visitors against the weights. */
export function srm(observed: readonly number[], weights: readonly number[]): SrmResult {
  const total = observed.reduce((sum, value) => sum + value, 0);
  const weightTotal = weights.reduce((sum, value) => sum + value, 0);
  const shares = observed.map((value) => (total > 0 ? value / total : 0));
  const expected = weights.map((weight) => (weightTotal > 0 ? (total * weight) / weightTotal : 0));
  const unexpected = observed.some((value, index) => value > 0 && (expected[index] ?? 0) === 0);
  if (unexpected) {
    return { chiSquare: Number.POSITIVE_INFINITY, pValue: 0, mismatch: true, shares };
  }
  const tested = expected
    .map((value, index) => ({ value, seen: observed[index] ?? 0 }))
    .filter((cell) => cell.value > 0);
  if (tested.length < 2 || tested.some((cell) => cell.value < MIN_EXPECTED)) {
    return { chiSquare: 0, pValue: 1, mismatch: false, shares };
  }
  const chiSquare = tested.reduce(
    (sum, cell) => sum + (cell.seen - cell.value) ** 2 / cell.value,
    0,
  );
  const pValue = chiSquare === 0 ? 1 : chiSquareSurvival(chiSquare, tested.length - 1);
  return { chiSquare, pValue, mismatch: pValue < SRM_P_THRESHOLD, shares };
}
