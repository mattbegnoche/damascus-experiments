import type { Counts } from './bayes';
import { chanceToBeatControl, chanceToBeBest } from './bayes';

/** Plan 09's rules for calling a test. */
export const MIN_DAYS = 7;
export const MIN_CONVERSIONS = 300;
export const LIKELY_CHANCE = 0.95;
export const STOP_CHANCE = 0.99;
const DAY_MS = 86_400_000;
const TIE_TOLERANCE = 1e-9;

export interface VariantCounts extends Counts {
  readonly key: string;
}

export type DateInput = Date | string | number;

export interface VerdictInput {
  /** Control first. */
  readonly variants: readonly VariantCounts[];
  /** When the current results period started. */
  readonly startedAt: DateInput;
  readonly now?: DateInput;
}

export type VerdictStatus = 'waiting' | 'no_winner_yet' | 'likely_winner' | 'winner';

export interface Verdict {
  readonly status: VerdictStatus;
  /** The variant ahead right now (it may be control), or null while they are tied. */
  readonly leader: string | null;
  /** The leader's chance to beat control (two variants) or to be best (three or more). */
  readonly chance: number;
  /** Auto-stop: the minimums are met and the leader passed 99%. */
  readonly shouldStop: boolean;
  /** The three auto-stop conditions, for "1 of 3 conditions met". */
  readonly conditions: {
    readonly chance: boolean;
    readonly days: boolean;
    readonly conversions: boolean;
  };
  readonly days: number;
  /** Conversions in the variant with the fewest. */
  readonly minConversions: number;
  /** Days until both minimums are met at the current pace; null when there is no pace yet. */
  readonly daysRemaining: number | null;
}

function toTime(value: DateInput): number {
  if (value instanceof Date) {
    return value.getTime();
  }
  return typeof value === 'string' ? Date.parse(value) : value;
}

function lead(variants: readonly VariantCounts[]): { leader: string | null; chance: number } {
  const [control, challenger] = variants;
  if (!control || !challenger) {
    return { leader: control?.key ?? null, chance: control ? 1 : 0 };
  }
  const chances =
    variants.length === 2
      ? [1 - chanceToBeatControl(control, challenger), chanceToBeatControl(control, challenger)]
      : chanceToBeBest(variants);
  const chance = Math.max(...chances);
  const isTie = chances.every((value) => Math.abs(value - chance) < TIE_TOLERANCE);
  return { leader: isTie ? null : (variants[chances.indexOf(chance)]?.key ?? null), chance };
}

function daysUntilMinimums(elapsedDays: number, variants: readonly VariantCounts[]): number | null {
  const timeLeft = Math.max(0, MIN_DAYS - elapsedDays);
  const lagging = variants.filter((variant) => variant.conversions < MIN_CONVERSIONS);
  if (
    lagging.length > 0 &&
    (elapsedDays <= 0 || lagging.some((variant) => variant.conversions <= 0))
  ) {
    return null;
  }
  const conversionsLeft = Math.max(
    0,
    ...lagging.map(
      (variant) => (MIN_CONVERSIONS - variant.conversions) / (variant.conversions / elapsedDays),
    ),
  );
  const remaining = Math.max(timeLeft, conversionsLeft);
  return remaining <= 0 ? 0 : Math.max(1, Math.round(remaining));
}

/**
 * Plan 09's verdict: nothing before 7 days and 300 conversions per variant;
 * then likely at 95% and a winner (auto-stop) at 99%. Two variants use chance
 * to beat control, three or more use chance to be best. Either way the
 * verdict names one leader or none, and the leader can be control.
 */
export function verdict(input: VerdictInput): Verdict {
  const elapsedDays = Math.max(
    0,
    (toTime(input.now ?? Date.now()) - toTime(input.startedAt)) / DAY_MS,
  );
  const minConversions =
    input.variants.length > 0
      ? Math.min(...input.variants.map((variant) => variant.conversions))
      : 0;
  const { leader, chance } = lead(input.variants);
  const conditions = {
    chance: chance >= STOP_CHANCE,
    days: elapsedDays >= MIN_DAYS,
    conversions: minConversions >= MIN_CONVERSIONS,
  };
  const isReady = conditions.days && conditions.conversions;
  const status: VerdictStatus = !isReady
    ? 'waiting'
    : conditions.chance
      ? 'winner'
      : chance >= LIKELY_CHANCE
        ? 'likely_winner'
        : 'no_winner_yet';
  return {
    status,
    leader,
    chance,
    shouldStop: status === 'winner',
    conditions,
    days: Math.floor(elapsedDays),
    minConversions,
    daysRemaining: daysUntilMinimums(elapsedDays, input.variants),
  };
}
