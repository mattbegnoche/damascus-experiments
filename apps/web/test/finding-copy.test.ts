import { describe, expect, it } from 'vitest';
import type { Experiment, GoalResult } from '../src/api/schemas';
import {
  type FindingFacts,
  findingMarkdown,
  findingNumbers,
  findingSummary,
  isBlankFinding,
  outcomeLines,
  outcomeTitle,
  relatedFindings,
} from '../src/findings/finding-copy';
import { labelVariants } from '../src/results/variant-labels';
import {
  BILLING,
  blankFinding,
  DEMO_FORM,
  FINDING_EXPERIMENTS,
  HERO,
  HERO_ANALYSIS,
  HERO_FINDING,
  LOGOS,
  NAV,
  SITE_FINDINGS,
} from './support/findings';
import { COMPLETED, NOW, RUNNING } from './support/fixtures';
import { analysis, goalResult, variantResult } from './support/results';

const VIEW_ALL = { key: 'view-all-works', name: 'View All Click', isPrimary: true };

const HERO_GOAL = goalResult({ ...DEMO_FORM, analysis: HERO_ANALYSIS });

function facts(experiment: Experiment, goal: GoalResult = HERO_GOAL): FindingFacts {
  return {
    experiment,
    labels: labelVariants(experiment.variants),
    goal,
    periodStartedAt: experiment.periodStartedAt ?? '',
  };
}

/** A test whose goals were all deleted. */
function withoutGoal(experiment: Experiment): FindingFacts {
  return { ...facts(experiment), goal: undefined };
}

/** Control won, with Variant B behind it. */
function behind(uplift: number, chance: number): GoalResult {
  return goalResult({
    ...VIEW_ALL,
    analysis: analysis({
      variants: [
        variantResult({ key: 'a' }),
        variantResult({ key: 'b', uplift, chanceToBeatControl: chance }),
      ],
      verdict: { leader: 'a', chance: 1 - chance },
    }),
  });
}

const THREE_WAY: Experiment = {
  ...COMPLETED,
  winner: 'c',
  variants: [
    { key: 'a', name: 'Control', weight: 34 },
    { key: 'b', name: 'Variant B', weight: 33 },
    { key: 'c', name: 'Variant C', weight: 33 },
  ],
};

const THREE_WAY_GOAL = goalResult({
  ...VIEW_ALL,
  analysis: analysis({
    variants: [
      variantResult({ key: 'a', chanceToBeBest: 0.04 }),
      variantResult({ key: 'b', uplift: 0.03, chanceToBeatControl: 0.6, chanceToBeBest: 0.05 }),
      variantResult({ key: 'c', uplift: 0.12, chanceToBeatControl: 0.95, chanceToBeBest: 0.91 }),
    ],
    verdict: { leader: 'c', chance: 0.91 },
  }),
});

const UNSEEN_GOAL = goalResult({
  ...VIEW_ALL,
  analysis: analysis({
    variants: [
      variantResult({ key: 'a', visitors: 0, conversions: 0, rate: null }),
      variantResult({
        key: 'b',
        visitors: 0,
        conversions: 0,
        rate: null,
        chanceToBeatControl: 0.5,
      }),
    ],
    verdict: { leader: null, chance: 0.5, days: 0 },
  }),
});

describe('the finding in a sentence', () => {
  it('quotes what each variant said, and how sure the test is', () => {
    expect(findingSummary(facts(HERO))).toBe(
      '“Ship pages without a developer” converted 19.4% more often than “Build sites your team can edit” on Demo Form Submission, with a 98.7% chance it’s better.',
    );
  });

  it.each([
    [0.84, 'an 84.0%'],
    [0.8, 'an 80.0%'],
    [0.08, 'an 8.0%'],
    [0.11, 'an 11.0%'],
    [0.118, 'an 11.8%'],
    [0.18, 'an 18.0%'],
    [0.018, 'a 1.8%'],
    [0.987, 'a 98.7%'],
    [1, 'a 100.0%'],
  ])('says “a” or “an” as %s is spoken', (chance, words) => {
    const goal = goalResult({
      ...VIEW_ALL,
      analysis: analysis({
        variants: [
          variantResult({ key: 'a' }),
          variantResult({ key: 'b', uplift: 0.2, chanceToBeatControl: chance }),
        ],
      }),
    });
    expect(findingSummary(facts(COMPLETED, goal))).toBe(
      `Variant B converted 20.0% more often than Control on View All Click, with ${words} chance it’s better.`,
    );
  });

  it('says when the variant converted less often', () => {
    const keptControl = { ...COMPLETED, winner: 'a' };
    expect(findingSummary(facts(keptControl, behind(-0.098, 0.022)))).toBe(
      'Variant B converted 9.8% less often than Control on View All Click, with a 2.2% chance it’s better.',
    );
  });

  it('says when the variants did about the same', () => {
    expect(findingSummary(facts({ ...COMPLETED, winner: null }, behind(0.0004, 0.51)))).toBe(
      'Variant B converted about as often as Control on View All Click.',
    );
  });

  it('judges three or more variants by chance to be best', () => {
    expect(findingSummary(facts(THREE_WAY, THREE_WAY_GOAL))).toBe(
      'Variant C converted 12.0% more often than Control on View All Click, with a 91.0% chance it’s the best.',
    );
  });

  it('says so when nobody saw the test', () => {
    expect(findingSummary(facts(COMPLETED, UNSEEN_GOAL))).toBe(
      'Nobody saw this test before it ended.',
    );
  });

  it('says nothing without a goal to measure', () => {
    expect(findingSummary(withoutGoal(HERO))).toBeUndefined();
  });
});

describe('the numbers', () => {
  it('gives the lift, the chance, the visitors and how long the test ran', () => {
    expect(findingNumbers(facts(HERO), NOW)).toEqual({
      goalName: 'Demo Form Submission',
      uplift: 0.194,
      chance: 0.987,
      chanceLabel: 'chance to beat control',
      visitors: 18_402,
      duration: '14 days',
      range: 'Dec 3 to Dec 17',
    });
  });

  it('gives chance to be best with three or more variants', () => {
    expect(findingNumbers(facts(THREE_WAY, THREE_WAY_GOAL), NOW)).toMatchObject({
      uplift: 0.12,
      chance: 0.91,
      chanceLabel: 'chance to be best',
    });
  });

  it.each([
    [0, 'Under a day'],
    [1, '1 day'],
    [28, '28 days'],
  ])('says %i full days as “%s”', (days, duration) => {
    const goal = goalResult({ ...DEMO_FORM, analysis: analysis({ verdict: { days } }) });
    expect(findingNumbers(facts(HERO, goal), NOW)?.duration).toBe(duration);
  });

  it('gives the year of a test from another year', () => {
    expect(findingNumbers(facts(COMPLETED), NOW)?.range).toBe('Nov 1, 2025 to Nov 20, 2025');
  });

  it('gives only the start of a test that has no end', () => {
    expect(findingNumbers(facts({ ...HERO, endedAt: null }), NOW)?.range).toBe('Since Dec 3');
  });

  it('has none without a goal to measure', () => {
    expect(findingNumbers(withoutGoal(HERO), NOW)).toBeUndefined();
  });
});

describe('the outcome', () => {
  it('says which variant won, when, and at what chance', () => {
    expect(outcomeLines(facts(HERO), NOW)).toEqual([
      { icon: 'trophy', title: 'Variant B won', caption: 'Declared Dec 17', tone: 'positive' },
      {
        icon: 'shield',
        title: 'Declared at 98.7%',
        caption: 'chance to beat control, short of the 99% to be sure',
        tone: 'neutral',
      },
    ]);
  });

  it('says when the winner was past the chance to be sure', () => {
    const goal = goalResult({
      ...DEMO_FORM,
      analysis: analysis({
        variants: [
          variantResult({ key: 'a' }),
          variantResult({ key: 'b', uplift: 0.25, chanceToBeatControl: 0.995 }),
        ],
      }),
    });
    expect(outcomeLines(facts(HERO, goal), NOW)[1]?.caption).toBe(
      'chance to beat control, past the 99% to be sure',
    );
  });

  it('gives no chance for control, which nothing was compared against', () => {
    expect(outcomeLines(facts(LOGOS, behind(-0.01, 0.4)), NOW)).toEqual([
      { icon: 'trophy', title: 'Control won', caption: 'Declared Oct 14', tone: 'neutral' },
    ]);
  });

  it('gives no chance for a test nobody saw', () => {
    expect(outcomeLines(facts(COMPLETED, UNSEEN_GOAL), NOW)).toHaveLength(1);
  });

  it('says when a test ended without a winner', () => {
    expect(outcomeLines(facts(BILLING), NOW)).toEqual([
      {
        icon: 'stop',
        title: 'Ended without a winner',
        caption: 'Ended Nov 20, 2025',
        tone: 'neutral',
      },
    ]);
  });

  it.each([
    [HERO, 'Variant B won'],
    [LOGOS, 'Control won'],
    [BILLING, 'Ended without a winner'],
    [RUNNING, 'Running'],
  ])('sums up how %s ended', (experiment, title) => {
    expect(outcomeTitle(experiment, labelVariants(experiment.variants))).toBe(title);
  });
});

describe('related findings', () => {
  function relatedIds(...args: Parameters<typeof relatedFindings>): string[] {
    return relatedFindings(...args).map(({ experiment }) => experiment.id);
  }

  it('finds the tests that share a tag, the most shared first', () => {
    expect(relatedIds(HERO_FINDING, SITE_FINDINGS, FINDING_EXPERIMENTS)).toEqual([
      LOGOS.id,
      NAV.id,
    ]);
  });

  it('leaves out tests that are gone', () => {
    expect(relatedIds(HERO_FINDING, SITE_FINDINGS, [HERO, NAV])).toEqual([NAV.id]);
  });

  it('keeps to the limit', () => {
    expect(relatedIds(HERO_FINDING, SITE_FINDINGS, FINDING_EXPERIMENTS, 1)).toEqual([LOGOS.id]);
  });

  it('finds none without tags', () => {
    expect(relatedIds(blankFinding(HERO.id), SITE_FINDINGS, FINDING_EXPERIMENTS)).toEqual([]);
  });
});

describe('the finding as Markdown', () => {
  it('writes the whole finding', () => {
    expect(findingMarkdown(facts(HERO), HERO_FINDING, NOW)).toBe(
      [
        '# Homepage hero headline',
        '',
        '**Naming the outcome beat naming the product.**',
        '',
        '“Ship pages without a developer” converted 19.4% more often than “Build sites your team can edit” on Demo Form Submission, with a 98.7% chance it’s better.',
        '',
        '- Outcome: Variant B won',
        '- Lift: +19.4% on Demo Form Submission',
        '- Chance to beat control: 98.7%',
        '- Visitors: 18,402',
        '- Ran: 14 days, Dec 3 to Dec 17',
        '',
        '## What We Tested',
        '',
        '- Control: Build sites your team can edit',
        '- Variant B (winner): Ship pages without a developer',
        '',
        '## Why We Ran It',
        '',
        'Visitors care more about not waiting on a developer than about editing features.',
        '',
        '## What We Learned',
        '',
        '- Outcome-first wording works in the homepage hero.',
        '- Phone visitors responded more than desktop visitors.',
        '',
        '## Test Next',
        '',
        '- Use outcome-first wording in the pricing page heading',
        '',
        'Tags: Headlines, Homepage',
        '',
      ].join('\n'),
    );
  });

  it('leaves out what nobody wrote', () => {
    expect(findingMarkdown(withoutGoal(COMPLETED), blankFinding(COMPLETED.id), NOW)).toBe(
      [
        '# CTA color',
        '',
        '- Outcome: Variant B won',
        '',
        '## What We Tested',
        '',
        '- Control',
        '- Variant B (winner)',
        '',
      ].join('\n'),
    );
  });
});

describe('a blank finding', () => {
  it('is one with nothing written', () => {
    expect(isBlankFinding(blankFinding(HERO.id))).toBe(true);
    expect(isBlankFinding({ ...blankFinding(HERO.id), tags: ['Homepage'] })).toBe(false);
    expect(isBlankFinding(HERO_FINDING)).toBe(false);
  });
});
