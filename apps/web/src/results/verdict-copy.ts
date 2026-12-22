import type { ExperimentStatus } from '@damascus/core';
import { LIKELY_CHANCE, MIN_CONVERSIONS, MIN_DAYS, STOP_CHANCE } from '@damascus/core';
import type { VerdictStat, VerdictTone } from '@damascus/ui';
import type { Analysis, VariantResult, Verdict } from '../api/schemas';
import { formatChance, formatUplift, formatWholePercent } from '../format';

export interface VerdictCopy {
  readonly title: string;
  readonly message: string;
  readonly tone: VerdictTone;
}

export interface VerdictContext {
  readonly analysis: Analysis;
  /** What to call each variant, by key. */
  readonly titles: ReadonlyMap<string, string>;
  /** The variant declared the winner, once someone has. */
  readonly declaredWinner: string | null;
  /** A live test gets advice; an ended one, a record of where it stood. */
  readonly status: ExperimentStatus;
}

const WAITING_FOR_VISITORS: VerdictCopy = {
  title: 'Waiting for visitors',
  message:
    'Results appear once people see the test. A visitor counts the first time a variant renders for them.',
  tone: 'neutral',
};

const PAUSED_NOTE = 'The test is paused, so visitors see control and nothing new is counted.';
/** Ended tests without a showing winner leave the manifest, so the SDKs render control. */
const ENDED_NOTE = "Visitors see control wherever the test is still in your site's code.";

/** Whether the test is running, or paused and able to resume. */
export function isLive(status: ExperimentStatus): boolean {
  return status === 'running' || status === 'paused';
}

/** Before anyone visits, every chance is only the prior's even odds, so none is shown. */
export function hasVisitors(analysis: Analysis): boolean {
  return analysis.variants.some((variant) => variant.visitors > 0);
}

/**
 * Whether core judged the test by chance to be best. It compares control and
 * the variants that get traffic, and works out chance to be best only when
 * that makes three or more, so its numbers say which measure it used.
 */
export function isMultiVariant(analysis: Analysis): boolean {
  return analysis.variants.some((variant) => variant.chanceToBeBest !== null);
}

function days(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

/**
 * The challenger the verdict is about: the only one, the leader, or the best
 * of the rest. A challenger without traffic isn't compared, so core gives it
 * no chance to beat control, and it's never the one.
 */
export function focusVariant(analysis: Analysis): VariantResult | undefined {
  const challengers = analysis.variants
    .slice(1)
    .filter((variant) => variant.chanceToBeatControl !== null);
  const leader = challengers.find((variant) => variant.key === analysis.verdict.leader);
  if (challengers.length <= 1 || leader) {
    return leader ?? challengers[0];
  }
  return challengers.reduce((best, variant) =>
    (variant.chanceToBeBest ?? 0) > (best.chanceToBeBest ?? 0) ? variant : best,
  );
}

/** The minimums a waiting test hasn't reached, such as "7 full days". */
function minimumsLeft(verdict: Verdict): string {
  const fullDays = `${MIN_DAYS} full days`;
  const conversions = `${MIN_CONVERSIONS} conversions per variant`;
  if (verdict.conditions.days && !verdict.conditions.conversions) {
    return conversions;
  }
  if (verdict.conditions.conversions && !verdict.conditions.days) {
    return fullDays;
  }
  return `${fullDays} and ${conversions}`;
}

/** How long until the minimums are met; a paused test makes no progress, so it gets no pace. */
function paceSentence(verdict: Verdict, isPaused: boolean): string {
  const target = minimumsLeft(verdict);
  if (isPaused) {
    return `It hasn't reached ${target} yet.`;
  }
  if (verdict.daysRemaining === null) {
    return `Calling it takes ${target}, and there aren't enough conversions yet to say how long that will take.`;
  }
  const left = Math.max(1, verdict.daysRemaining);
  const more = left === 1 ? '1 more day' : `${left} more days`;
  return `At this pace it needs about ${more} to reach ${target}.`;
}

function tiedSentence(analysis: Analysis): string {
  return isMultiVariant(analysis) ? 'No variant is ahead yet.' : 'Neither variant is ahead yet.';
}

function waitingCopy(
  analysis: Analysis,
  leader: string | undefined,
  isPaused: boolean,
): VerdictCopy {
  const lead =
    leader === undefined
      ? tiedSentence(analysis)
      : `${leader} is ahead (${formatChance(analysis.verdict.chance)}), but it's too early to call.`;
  return {
    title: 'No clear winner yet',
    message: `${lead} ${paceSentence(analysis.verdict, isPaused)}`,
    tone: 'neutral',
  };
}

function noWinnerCopy(analysis: Analysis, leader: string | undefined): VerdictCopy {
  const lead =
    leader === undefined
      ? 'The variants are doing about the same.'
      : `${leader} is ahead, but ${formatChance(analysis.verdict.chance)} isn't enough to call it.`;
  return {
    title: 'No winner yet',
    message: `${lead} A small difference can take weeks to show, so keep it running for a clearer answer.`,
    tone: 'neutral',
  };
}

function controlLeadsCopy(analysis: Analysis, focus: string, isFinal: boolean): VerdictCopy {
  const isMulti = isMultiVariant(analysis);
  const chance = formatChance(analysis.verdict.chance);
  const measure = isMulti ? 'chance to be best' : 'chance of being better';
  const next = isFinal
    ? 'Keep control.'
    : `Keep control, or wait for ${formatWholePercent(STOP_CHANCE)} to be sure.`;
  const title = isFinal
    ? 'Control is the winner'
    : isMulti
      ? 'Control is very likely best'
      : `${focus} is very likely worse`;
  return { title, message: `Control has a ${chance} ${measure}. ${next}`, tone: 'warning' };
}

function challengerLeadsCopy(analysis: Analysis, leader: string, isFinal: boolean): VerdictCopy {
  const measure = isMultiVariant(analysis) ? 'chance to be best' : 'chance to beat control';
  if (isFinal) {
    return {
      title: `${leader} is the winner`,
      message: `It reached ${formatWholePercent(STOP_CHANCE)} ${measure} with the minimums met. Declare it the winner to show it to every visitor.`,
      tone: 'winner',
    };
  }
  return {
    title: `${leader} is very likely better`,
    message: `It passed ${formatWholePercent(LIKELY_CHANCE)} ${measure}. You can declare it the winner now, or wait for ${formatWholePercent(STOP_CHANCE)} to be sure.`,
    tone: 'winner',
  };
}

function declaredCopy(winner: string, isControl: boolean, isArchived: boolean): VerdictCopy {
  const title = `${winner} won`;
  if (isArchived) {
    return {
      title,
      message: `Declared the winner before the test was archived. ${ENDED_NOTE}`,
      tone: 'neutral',
    };
  }
  return isControl
    ? {
        title,
        message: 'Declared the winner, so every visitor sees control again.',
        tone: 'neutral',
      }
    : {
        title,
        message:
          "Declared the winner, so every visitor sees it until you ship it in your site's code and archive the test.",
        tone: 'winner',
      };
}

function standingAtEnd(analysis: Analysis, titles: ReadonlyMap<string, string>): string {
  if (!hasVisitors(analysis)) {
    return 'Nobody saw it before it ended.';
  }
  const { leader, chance } = analysis.verdict;
  if (leader === null) {
    return `When it ended, ${isMultiVariant(analysis) ? 'no variant' : 'neither variant'} was ahead.`;
  }
  return `When it ended, ${titles.get(leader) ?? leader} was ahead (${formatChance(chance)}).`;
}

function liveCopy(
  analysis: Analysis,
  titles: ReadonlyMap<string, string>,
  isPaused: boolean,
): VerdictCopy {
  const { verdict } = analysis;
  const title = (key: string): string => titles.get(key) ?? key;
  const leader = verdict.leader === null ? undefined : title(verdict.leader);
  if (verdict.status === 'waiting') {
    return waitingCopy(analysis, leader, isPaused);
  }
  if (verdict.status === 'no_winner_yet' || leader === undefined) {
    return noWinnerCopy(analysis, leader);
  }
  const focus = focusVariant(analysis);
  const isFinal = verdict.status === 'winner';
  return verdict.leader === analysis.variants[0]?.key
    ? controlLeadsCopy(analysis, focus ? title(focus.key) : leader, isFinal)
    : challengerLeadsCopy(analysis, leader, isFinal);
}

/**
 * The verdict banner's words, said with the confidence the data supports:
 * no leader is named without a lead, control leading is a warning, and an
 * ended test gets a record of where it stood rather than advice.
 */
export function describeVerdict(context: VerdictContext): VerdictCopy {
  const { analysis, titles, declaredWinner, status } = context;
  if (declaredWinner !== null) {
    return declaredCopy(
      titles.get(declaredWinner) ?? declaredWinner,
      declaredWinner === analysis.variants[0]?.key,
      status === 'archived',
    );
  }
  if (!isLive(status)) {
    return {
      title: 'Ended without a winner',
      message: `${standingAtEnd(analysis, titles)} ${ENDED_NOTE}`,
      tone: 'neutral',
    };
  }
  const isPaused = status === 'paused';
  const copy = hasVisitors(analysis) ? liveCopy(analysis, titles, isPaused) : WAITING_FOR_VISITORS;
  return isPaused ? { ...copy, message: `${copy.message} ${PAUSED_NOTE}` } : copy;
}

/** Only a running test makes progress, so only it gets an estimate. */
function minimumsValue(verdict: Verdict, status: ExperimentStatus): string {
  if (verdict.conditions.days && verdict.conditions.conversions) {
    return 'Met';
  }
  if (!isLive(status)) {
    return 'Not met';
  }
  return status === 'paused' || verdict.daysRemaining === null
    ? 'Not yet'
    : `In ≈ ${days(Math.max(1, verdict.daysRemaining))}`;
}

/** The banner's numbers: the focus challenger's chance and uplift, and time to the minimums. */
export function verdictStats(analysis: Analysis, status: ExperimentStatus): VerdictStat[] {
  const isMulti = isMultiVariant(analysis);
  const focus = focusVariant(analysis);
  const chance = hasVisitors(analysis)
    ? ((isMulti ? focus?.chanceToBeBest : focus?.chanceToBeatControl) ?? null)
    : null;
  const uplift = focus?.uplift ?? null;
  return [
    { label: isMulti ? 'Chance to Be Best' : 'Chance to Beat', value: formatChance(chance) },
    { label: 'Uplift', value: formatUplift(uplift), isPositive: uplift !== null && uplift > 0 },
    { label: 'Minimums', value: minimumsValue(analysis.verdict, status) },
  ];
}
