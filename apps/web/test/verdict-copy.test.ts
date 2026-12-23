import type { ExperimentStatus } from '@damascus/core';
import { describe, expect, it } from 'vitest';
import type { Analysis } from '../src/api/schemas';
import {
  describeVerdict,
  focusVariant,
  isMultiVariant,
  verdictStats,
} from '../src/results/verdict-copy';
import { analysis, CONTROL_RESULT, VARIANT_B_RESULT, variantResult } from './support/results';

const TITLES: ReadonlyMap<string, string> = new Map([
  ['a', 'Control'],
  ['b', 'Variant B'],
  ['c', 'Variant C'],
]);

const PAUSED_NOTE = 'The test is paused, so visitors see control and nothing new is counted.';
const ENDED_NOTE = "Visitors see control wherever the test is still in your site's code.";

function copyFor(
  subject: Analysis,
  extra: { declaredWinner?: string; status?: ExperimentStatus } = {},
) {
  return describeVerdict({
    analysis: subject,
    titles: TITLES,
    declaredWinner: extra.declaredWinner ?? null,
    status: extra.status ?? 'running',
  });
}

const MINIMUMS_MET = {
  conditions: { chance: false, days: true, conversions: true },
  daysRemaining: 0,
};

/** As the Worker reports a test nobody has seen: the prior's even chance. */
const NO_VISITORS = analysis({
  variants: [
    variantResult({ key: 'a', visitors: 0, conversions: 0, rate: null }),
    variantResult({ key: 'b', visitors: 0, conversions: 0, rate: null, chanceToBeatControl: 0.5 }),
  ],
  verdict: { leader: null, chance: 0.5 },
});

/** C was set to 0%, so core compares only control and B, by chance to beat control. */
const C_WITHOUT_TRAFFIC = [
  CONTROL_RESULT,
  VARIANT_B_RESULT,
  variantResult({ key: 'c', visitors: 0, conversions: 0, rate: null }),
];

const THREE_WAY = [
  CONTROL_RESULT,
  variantResult({ key: 'b', chanceToBeatControl: 0.7, chanceToBeBest: 0.5 }),
  variantResult({ key: 'c', chanceToBeatControl: 0.6, chanceToBeBest: 0.3 }),
];

describe('describeVerdict while waiting on the minimums', () => {
  it('names the leader but says it is too early, and how long is left', () => {
    expect(copyFor(analysis())).toEqual({
      title: 'No clear winner yet',
      message:
        "Variant B is ahead (84.0%), but it's too early to call. At this pace it needs about 9 more days to reach 7 full days and 300 conversions per variant.",
      tone: 'neutral',
    });
  });

  it('names only the minimums still to reach', () => {
    const daysMet = analysis({
      verdict: { conditions: { chance: false, days: true, conversions: false } },
    });
    expect(copyFor(daysMet).message).toMatch(/to reach 300 conversions per variant\.$/);
    const conversionsMet = analysis({
      verdict: { conditions: { chance: false, days: false, conversions: true } },
    });
    expect(copyFor(conversionsMet).message).toMatch(/to reach 7 full days\.$/);
  });

  it('counts one day as a day', () => {
    expect(copyFor(analysis({ verdict: { daysRemaining: 1 } })).message).toContain(
      'about 1 more day to reach',
    );
  });

  it('says when there is no pace to estimate from yet', () => {
    expect(copyFor(analysis({ verdict: { daysRemaining: null } })).message).toContain(
      "Calling it takes 7 full days and 300 conversions per variant, and there aren't enough conversions yet to say how long that will take.",
    );
  });

  it('names no leader while they are tied', () => {
    expect(copyFor(analysis({ verdict: { leader: null } })).message).toMatch(
      /^Neither variant is ahead yet\./,
    );
    expect(copyFor(analysis({ variants: THREE_WAY, verdict: { leader: null } })).message).toMatch(
      /^No variant is ahead yet\./,
    );
  });

  it('waits for visitors before saying anything about the variants', () => {
    expect(copyFor(NO_VISITORS)).toEqual({
      title: 'Waiting for visitors',
      message:
        'Results appear once people see the test. A visitor counts the first time a variant renders for them.',
      tone: 'neutral',
    });
  });
});

describe('describeVerdict while paused', () => {
  it('says which minimums are missing, with no pace while nothing is counted', () => {
    expect(copyFor(analysis(), { status: 'paused' }).message).toBe(
      `Variant B is ahead (84.0%), but it's too early to call. It hasn't reached 7 full days and 300 conversions per variant yet. ${PAUSED_NOTE}`,
    );
  });

  it('notes the pause after any other verdict', () => {
    const likely = analysis({
      verdict: { ...MINIMUMS_MET, status: 'likely_winner', chance: 0.97 },
    });
    expect(copyFor(likely, { status: 'paused' }).message).toBe(
      `It passed 95% chance to beat control. You can declare it the winner now, or wait for 99% to be sure. ${PAUSED_NOTE}`,
    );
    expect(copyFor(NO_VISITORS, { status: 'paused' }).message).toBe(
      `Results appear once people see the test. A visitor counts the first time a variant renders for them. ${PAUSED_NOTE}`,
    );
  });
});

describe('describeVerdict once the minimums are met', () => {
  const met = MINIMUMS_MET;

  it('holds off when the leader is short of 95%', () => {
    expect(copyFor(analysis({ verdict: { ...met, status: 'no_winner_yet' } }))).toEqual({
      title: 'No winner yet',
      message:
        "Variant B is ahead, but 84.0% isn't enough to call it. A small difference can take weeks to show, so keep it running for a clearer answer.",
      tone: 'neutral',
    });
    expect(
      copyFor(analysis({ verdict: { ...met, status: 'no_winner_yet', leader: null } })).message,
    ).toMatch(/^The variants are doing about the same\./);
  });

  it('calls a challenger very likely better at 95%', () => {
    const likely = analysis({ verdict: { ...met, status: 'likely_winner', chance: 0.97 } });
    expect(copyFor(likely)).toEqual({
      title: 'Variant B is very likely better',
      message:
        'It passed 95% chance to beat control. You can declare it the winner now, or wait for 99% to be sure.',
      tone: 'winner',
    });
  });

  it('warns when control is the likely winner', () => {
    const controlAhead = { ...met, status: 'likely_winner' as const, leader: 'a', chance: 0.96 };
    expect(copyFor(analysis({ verdict: controlAhead }))).toEqual({
      title: 'Variant B is very likely worse',
      message:
        'Control has a 96.0% chance of being better. Keep control, or wait for 99% to be sure.',
      tone: 'warning',
    });
    expect(copyFor(analysis({ variants: THREE_WAY, verdict: controlAhead }))).toEqual({
      title: 'Control is very likely best',
      message: 'Control has a 96.0% chance to be best. Keep control, or wait for 99% to be sure.',
      tone: 'warning',
    });
  });

  it('names the winner at 99%', () => {
    const won = { ...met, status: 'winner' as const, chance: 0.995 };
    expect(copyFor(analysis({ verdict: won }))).toEqual({
      title: 'Variant B is the winner',
      message:
        'It reached 99% chance to beat control with the minimums met. Declare it the winner to show it to every visitor.',
      tone: 'winner',
    });
    expect(copyFor(analysis({ variants: THREE_WAY, verdict: won })).message).toContain(
      '99% chance to be best',
    );
    expect(copyFor(analysis({ verdict: { ...won, leader: 'a' } }))).toEqual({
      title: 'Control is the winner',
      message: 'Control has a 99.5% chance of being better. Keep control.',
      tone: 'warning',
    });
  });

  it('falls back to no winner when a confident verdict has no leader', () => {
    expect(copyFor(analysis({ verdict: { ...met, status: 'winner', leader: null } })).title).toBe(
      'No winner yet',
    );
  });
});

describe('describeVerdict after a winner is declared', () => {
  it('says which variant won', () => {
    expect(copyFor(analysis(), { declaredWinner: 'b', status: 'completed' })).toEqual({
      title: 'Variant B won',
      message:
        "Declared the winner, so every visitor sees it until you ship it in your site's code and archive the test.",
      tone: 'winner',
    });
    expect(copyFor(analysis(), { declaredWinner: 'a', status: 'completed' })).toEqual({
      title: 'Control won',
      message: 'Declared the winner, so every visitor sees control again.',
      tone: 'neutral',
    });
  });

  it('says an archived winner no longer shows', () => {
    expect(copyFor(analysis(), { declaredWinner: 'b', status: 'archived' })).toEqual({
      title: 'Variant B won',
      message: `Declared the winner before the test was archived. ${ENDED_NOTE}`,
      tone: 'neutral',
    });
  });
});

describe('describeVerdict after the test ended without a winner', () => {
  it('says where the variants stood, with no advice about what to do next', () => {
    expect(copyFor(analysis(), { status: 'archived' })).toEqual({
      title: 'Ended without a winner',
      message: `When it ended, Variant B was ahead (84.0%). ${ENDED_NOTE}`,
      tone: 'neutral',
    });
  });

  it('says when nothing was ahead, or nobody saw it', () => {
    expect(copyFor(analysis({ verdict: { leader: null } }), { status: 'archived' }).message).toBe(
      `When it ended, neither variant was ahead. ${ENDED_NOTE}`,
    );
    expect(
      copyFor(analysis({ variants: THREE_WAY, verdict: { leader: null } }), { status: 'archived' })
        .message,
    ).toBe(`When it ended, no variant was ahead. ${ENDED_NOTE}`);
    expect(copyFor(NO_VISITORS, { status: 'archived' }).message).toBe(
      `Nobody saw it before it ended. ${ENDED_NOTE}`,
    );
  });
});

describe('verdictStats', () => {
  it("shows the challenger's chance, its uplift and the time left", () => {
    expect(verdictStats(analysis(), 'running')).toEqual([
      { label: 'Chance to Beat', value: '84.0%' },
      { label: 'Uplift', value: '+20.0%', isPositive: true },
      { label: 'Minimums', value: 'In ≈ 9 days' },
    ]);
  });

  it('says when the minimums are met or have no estimate', () => {
    const met = analysis({ verdict: MINIMUMS_MET });
    expect(verdictStats(met, 'running')[2]).toEqual({ label: 'Minimums', value: 'Met' });
    expect(verdictStats(analysis({ verdict: { daysRemaining: null } }), 'running')[2]?.value).toBe(
      'Not yet',
    );
    expect(verdictStats(analysis({ verdict: { daysRemaining: 1 } }), 'running')[2]?.value).toBe(
      'In ≈ 1 day',
    );
  });

  it('gives no estimate while paused, and a final answer once ended', () => {
    expect(verdictStats(analysis(), 'paused')[2]?.value).toBe('Not yet');
    expect(verdictStats(analysis(), 'completed')[2]?.value).toBe('Not met');
    expect(verdictStats(analysis(), 'archived')[2]?.value).toBe('Not met');
    expect(verdictStats(analysis({ verdict: MINIMUMS_MET }), 'completed')[2]?.value).toBe('Met');
  });

  it('shows no chance before anyone visits, when it is only the prior', () => {
    expect(verdictStats(NO_VISITORS, 'running')[0]).toEqual({
      label: 'Chance to Beat',
      value: '—',
    });
  });

  it('keeps a loss plain', () => {
    const behind = analysis({ variants: [CONTROL_RESULT, { ...VARIANT_B_RESULT, uplift: -0.05 }] });
    expect(verdictStats(behind, 'running')[1]).toEqual({
      label: 'Uplift',
      value: '−5.0%',
      isPositive: false,
    });
  });

  it('uses chance to be best with three or more variants', () => {
    expect(verdictStats(analysis({ variants: THREE_WAY }), 'running')[0]).toEqual({
      label: 'Chance to Be Best',
      value: '50.0%',
    });
  });
});

describe('isMultiVariant', () => {
  it('counts only the variants core compares', () => {
    expect(isMultiVariant(analysis({ variants: THREE_WAY }))).toBe(true);
    expect(isMultiVariant(analysis({ variants: C_WITHOUT_TRAFFIC }))).toBe(false);
  });

  it('judges a test with a variant left out by chance to beat control', () => {
    const subject = analysis({ variants: C_WITHOUT_TRAFFIC, verdict: { leader: null } });
    expect(verdictStats(subject, 'running')[0]).toEqual({
      label: 'Chance to Beat',
      value: '84.0%',
    });
    expect(copyFor(subject).message).toMatch(/^Neither variant is ahead yet\./);
  });
});

describe('focusVariant', () => {
  it('picks the challenger a verdict is about', () => {
    expect(focusVariant(analysis())?.key).toBe('b');
    expect(focusVariant(analysis({ variants: THREE_WAY, verdict: { leader: 'c' } }))?.key).toBe(
      'c',
    );
    // Control leads: the best of the rest.
    expect(focusVariant(analysis({ variants: THREE_WAY, verdict: { leader: 'a' } }))?.key).toBe(
      'b',
    );
    expect(focusVariant(analysis({ variants: [CONTROL_RESULT] }))).toBeUndefined();
    // B has no traffic, so core left it out: C is the only challenger.
    const bWithoutTraffic = [
      CONTROL_RESULT,
      variantResult({ key: 'b', visitors: 0, conversions: 0, rate: null }),
      variantResult({ key: 'c', chanceToBeatControl: 0.3 }),
    ];
    expect(
      focusVariant(analysis({ variants: bWithoutTraffic, verdict: { leader: 'a' } }))?.key,
    ).toBe('c');
  });
});
