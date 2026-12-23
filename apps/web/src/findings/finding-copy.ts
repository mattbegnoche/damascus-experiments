import type { ExperimentStatus } from '@damascus/core';
import { STOP_CHANCE } from '@damascus/core';
import type { IconName } from '@damascus/ui/icons';
import type { Analysis, Experiment, Finding, GoalResult, VariantResult } from '../api/schemas';
import {
  formatChance,
  formatCount,
  formatDate,
  formatDays,
  formatUplift,
  formatUpliftSize,
  formatWholePercent,
  upliftDirection,
} from '../format';
import type { VariantLabel } from '../results/variant-labels';
import { focusVariant, hasVisitors, isMultiVariant } from '../results/verdict-copy';

/** How many related findings the page lists. */
const RELATED_LIMIT = 3;
/** Chances compare at the precision they show, so 98.96% isn't "short of 99%" beside "99.0%". */
const CHANCE_PRECISION = 1000;

/** What a finding's numbers and sentences come from. */
export interface FindingFacts {
  readonly experiment: Experiment;
  readonly labels: readonly VariantLabel[];
  /** The primary goal's numbers. Undefined when the test's goals were deleted. */
  readonly goal: GoalResult | undefined;
  /** When the period the numbers count began. */
  readonly periodStartedAt: string;
}

export interface FindingNumbers {
  readonly goalName: string;
  readonly uplift: number | null;
  readonly chance: number | null;
  /** "chance to beat control", or "chance to be best" with three or more variants. */
  readonly chanceLabel: string;
  readonly visitors: number;
  /** How long the test ran, such as "14 days". */
  readonly duration: string;
  /** When it ran, such as "Dec 3 to Dec 17". */
  readonly range: string;
}

export type OutcomeTone = 'positive' | 'neutral';

/** One line of the outcome card, such as "Variant B won · Declared Dec 17". */
export interface OutcomeLine {
  readonly icon: IconName;
  readonly title: string;
  readonly caption: string | undefined;
  readonly tone: OutcomeTone;
}

export interface RelatedFinding {
  readonly experiment: Experiment;
  readonly finding: Finding;
}

const STATUS_TITLES: Readonly<Record<ExperimentStatus, string>> = {
  draft: 'Draft',
  running: 'Running',
  paused: 'Paused',
  completed: 'Ended without a winner',
  archived: 'Ended without a winner',
};

function isControl(experiment: Experiment, key: string): boolean {
  return experiment.variants[0]?.key === key;
}

function titleOf(labels: readonly VariantLabel[], key: string): string {
  return labels.find((label) => label.key === key)?.title ?? key;
}

/** A variant as a sentence names it: its own words in quotes, else its title. */
function spokenName(labels: readonly VariantLabel[], key: string): string {
  const label = labels.find((candidate) => candidate.key === key);
  if (!label) {
    return key;
  }
  return label.detail === undefined ? label.title : `“${label.detail}”`;
}

/** "a" or "an", as a number written in digits is spoken: an 8, an 11, an 18, an 80. */
function article(spoken: string): 'a' | 'an' {
  return /^(8|1[18](?!\d))/.test(spoken) ? 'an' : 'a';
}

function chanceLabel(analysis: Analysis): string {
  return isMultiVariant(analysis) ? 'chance to be best' : 'chance to beat control';
}

/** The variant's chance by the measure core judged the test with. */
function chanceOf(analysis: Analysis, variant: VariantResult): number | null {
  return isMultiVariant(analysis) ? variant.chanceToBeBest : variant.chanceToBeatControl;
}

/** The variant a finding is about: the winner when a challenger won, else the one the verdict is about. */
function featuredVariant(experiment: Experiment, goal: GoalResult): VariantResult | undefined {
  const { winner } = experiment;
  const declared =
    winner === null || isControl(experiment, winner)
      ? undefined
      : goal.analysis.variants.find((variant) => variant.key === winner);
  return declared ?? focusVariant(goal.analysis);
}

/**
 * The finding in one sentence, from the primary goal's numbers, such as
 * "Variant B converted 19.4% more often than Control on Signup, with a 98.7%
 * chance it's better."
 */
export function findingSummary(facts: FindingFacts): string | undefined {
  const { experiment, labels, goal } = facts;
  if (!goal) {
    return undefined;
  }
  if (!hasVisitors(goal.analysis)) {
    return 'Nobody saw this test before it ended.';
  }
  const featured = featuredVariant(experiment, goal);
  const control = goal.analysis.variants[0];
  if (!featured || !control || featured.uplift === null) {
    return undefined;
  }
  const name = spokenName(labels, featured.key);
  const controlName = spokenName(labels, control.key);
  const direction = upliftDirection(featured.uplift);
  if (direction === 0) {
    return `${name} converted about as often as ${controlName} on ${goal.name}.`;
  }
  const comparison = direction > 0 ? 'more often' : 'less often';
  const lead = `${name} converted ${formatUpliftSize(featured.uplift)} ${comparison} than ${controlName} on ${goal.name}`;
  const chance = chanceOf(goal.analysis, featured);
  if (chance === null) {
    return `${lead}.`;
  }
  const spoken = formatChance(chance);
  const claim = isMultiVariant(goal.analysis) ? 'it’s the best' : 'it’s better';
  return `${lead}, with ${article(spoken)} ${spoken} chance ${claim}.`;
}

/** The headline numbers: the lift and chance of the variant the finding is about, the traffic and the time. */
export function findingNumbers(facts: FindingFacts, now: number): FindingNumbers | undefined {
  const { experiment, goal, periodStartedAt } = facts;
  if (!goal) {
    return undefined;
  }
  const { analysis } = goal;
  const featured = featuredVariant(experiment, goal);
  const started = formatDate(periodStartedAt, now);
  return {
    goalName: goal.name,
    uplift: featured?.uplift ?? null,
    chance: featured && hasVisitors(analysis) ? chanceOf(analysis, featured) : null,
    chanceLabel: chanceLabel(analysis),
    visitors: analysis.variants.reduce((total, variant) => total + variant.visitors, 0),
    duration: formatDays(analysis.verdict.days),
    range:
      experiment.endedAt === null
        ? `Since ${started}`
        : `${started} to ${formatDate(experiment.endedAt, now)}`,
  };
}

/** How a test ended, in a few words: "Variant B won", or its status while it hasn't. */
export function outcomeTitle(experiment: Experiment, labels: readonly VariantLabel[]): string {
  return experiment.winner === null
    ? STATUS_TITLES[experiment.status]
    : `${titleOf(labels, experiment.winner)} won`;
}

function declaredChance(goal: GoalResult, winner: string): number | null {
  const variant = goal.analysis.variants.find((candidate) => candidate.key === winner);
  return variant && hasVisitors(goal.analysis) ? chanceOf(goal.analysis, variant) : null;
}

function chanceLine(analysis: Analysis, chance: number): OutcomeLine {
  const sure = formatWholePercent(STOP_CHANCE);
  const shown = Math.round(chance * CHANCE_PRECISION) / CHANCE_PRECISION;
  const standing = shown >= STOP_CHANCE ? 'past' : 'short of';
  return {
    icon: 'shield',
    title: `Declared at ${formatChance(chance)}`,
    caption: `${chanceLabel(analysis)}, ${standing} the ${sure} to be sure`,
    tone: 'neutral',
  };
}

/**
 * Who won and when, and, for a challenger, the chance it was declared at.
 * Control is what the others were measured against, so it has no chance of its own.
 */
export function outcomeLines(facts: FindingFacts, now: number): OutcomeLine[] {
  const { experiment, labels, goal } = facts;
  const ended = experiment.endedAt === null ? undefined : formatDate(experiment.endedAt, now);
  const { winner } = experiment;
  if (winner === null) {
    return [
      {
        icon: 'stop',
        title: outcomeTitle(experiment, labels),
        caption: ended === undefined ? undefined : `Ended ${ended}`,
        tone: 'neutral',
      },
    ];
  }
  const isChallenger = !isControl(experiment, winner);
  const declared: OutcomeLine = {
    icon: 'trophy',
    title: outcomeTitle(experiment, labels),
    caption: ended === undefined ? undefined : `Declared ${ended}`,
    tone: isChallenger ? 'positive' : 'neutral',
  };
  const chance = isChallenger && goal ? declaredChance(goal, winner) : null;
  return chance === null || !goal ? [declared] : [declared, chanceLine(goal.analysis, chance)];
}

/** How a related test ended and when, such as "Control won · Oct 14", for its row. */
export function relatedCaption(
  experiment: Experiment,
  labels: readonly VariantLabel[],
  now: number,
): string {
  const title = outcomeTitle(experiment, labels);
  return experiment.endedAt === null ? title : `${title} · ${formatDate(experiment.endedAt, now)}`;
}

/** Whether a challenger won, which the screens mark in green. */
export function challengerWon(experiment: Experiment): boolean {
  return experiment.winner !== null && !isControl(experiment, experiment.winner);
}

function sameTag(tag: string): string {
  return tag.trim().toLowerCase();
}

/**
 * Other tests whose write-ups share a tag with this one, those sharing the
 * most first, then the most recently written. Tags match whatever their case.
 */
export function relatedFindings(
  finding: Finding,
  findings: readonly Finding[],
  experiments: readonly Experiment[],
  limit: number = RELATED_LIMIT,
): RelatedFinding[] {
  const tags = new Set(finding.tags.map(sameTag));
  if (tags.size === 0) {
    return [];
  }
  const byId = new Map(experiments.map((experiment) => [experiment.id, experiment]));
  const matches = findings.flatMap((other) => {
    const experiment = byId.get(other.experimentId);
    const shared = new Set(other.tags.map(sameTag).filter((tag) => tags.has(tag))).size;
    return experiment && other.experimentId !== finding.experimentId && shared > 0
      ? [{ experiment, finding: other, shared }]
      : [];
  });
  return matches
    .sort((first, second) => second.shared - first.shared)
    .slice(0, limit)
    .map(({ experiment, finding: other }) => ({ experiment, finding: other }));
}

/** Nothing written: no headline, points, ideas or tags. */
export function isBlankFinding(finding: Finding): boolean {
  return (
    finding.headline === '' &&
    finding.learned.length === 0 &&
    finding.next.length === 0 &&
    finding.tags.length === 0
  );
}

function bullets(lines: readonly string[]): string {
  return lines.map((line) => `- ${line}`).join('\n');
}

function section(title: string, body: string): string {
  return `## ${title}\n\n${body}`;
}

function capitalized(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

function numberLines(numbers: FindingNumbers | undefined): string[] {
  if (!numbers) {
    return [];
  }
  return [
    ...(numbers.uplift === null
      ? []
      : [`Lift: ${formatUplift(numbers.uplift)} on ${numbers.goalName}`]),
    ...(numbers.chance === null
      ? []
      : [`${capitalized(numbers.chanceLabel)}: ${formatChance(numbers.chance)}`]),
    `Visitors: ${formatCount(numbers.visitors)}`,
    `Ran: ${numbers.duration}, ${numbers.range}`,
  ];
}

function testedLine(label: VariantLabel, winner: string | null): string {
  const mark = label.key === winner ? ' (winner)' : '';
  return label.detail === undefined
    ? `${label.title}${mark}`
    : `${label.title}${mark}: ${label.detail}`;
}

/** The finding as Markdown, for a wiki page or a proposal. Sections nobody wrote are left out. */
export function findingMarkdown(facts: FindingFacts, finding: Finding, now: number): string {
  const { experiment, labels } = facts;
  const blocks = [
    `# ${experiment.name}`,
    finding.headline === '' ? undefined : `**${finding.headline}**`,
    findingSummary(facts),
    bullets([
      `Outcome: ${outcomeTitle(experiment, labels)}`,
      ...numberLines(findingNumbers(facts, now)),
    ]),
    section('What We Tested', bullets(labels.map((label) => testedLine(label, experiment.winner)))),
    experiment.hypothesis ? section('Why We Ran It', experiment.hypothesis) : undefined,
    finding.learned.length > 0 ? section('What We Learned', bullets(finding.learned)) : undefined,
    finding.next.length > 0 ? section('Test Next', bullets(finding.next)) : undefined,
    finding.tags.length > 0 ? `Tags: ${finding.tags.join(', ')}` : undefined,
  ];
  return `${blocks.filter((block) => block !== undefined).join('\n\n')}\n`;
}
