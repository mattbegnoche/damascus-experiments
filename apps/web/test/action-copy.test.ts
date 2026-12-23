import { describe, expect, it } from 'vitest';
import {
  archiveCopy,
  suggestedWinner,
  winnerChoiceDetail,
} from '../src/experiments/actions/action-copy';
import { COMPLETED, RUNNING } from './support/fixtures';
import { analysis, variantResult } from './support/results';

const CONTROL_LABEL = { key: 'a', title: 'Control', detail: 'Build sites your team can edit' };
const B_LABEL = { key: 'b', title: 'Variant B', detail: 'Ship pages without a developer' };

const UNSEEN = analysis({
  variants: [
    variantResult({ key: 'a', visitors: 0, conversions: 0, rate: null }),
    variantResult({ key: 'b', visitors: 0, conversions: 0, rate: null, chanceToBeatControl: 0.5 }),
  ],
  verdict: { leader: null },
});

describe('suggestedWinner', () => {
  it('suggests whoever leads, control included', () => {
    expect(suggestedWinner(RUNNING.variants, analysis({ verdict: { leader: 'a' } }))).toBe('a');
  });

  it('suggests the first challenger before anyone leads', () => {
    expect(suggestedWinner(RUNNING.variants)).toBe('b');
    expect(suggestedWinner(RUNNING.variants, UNSEEN)).toBe('b');
  });

  it('ignores a leader the test no longer has', () => {
    expect(suggestedWinner(RUNNING.variants, analysis({ verdict: { leader: 'z' } }))).toBe('b');
  });

  it('falls back to control, then nothing, for a test without challengers', () => {
    expect(suggestedWinner([{ key: 'a', name: 'Control', weight: 100 }])).toBe('a');
    expect(suggestedWinner([])).toBe('');
  });
});

describe('winnerChoiceDetail', () => {
  it('reminds what control is', () => {
    expect(winnerChoiceDetail(CONTROL_LABEL, true, analysis())).toBe(
      'What visitors saw before the test',
    );
  });

  it("gives a challenger's chance and uplift once anyone has seen the test", () => {
    expect(winnerChoiceDetail(B_LABEL, false, analysis())).toBe(
      '84.0% chance to beat control · +20.0%',
    );
  });

  it("gives a challenger's own name until then", () => {
    expect(winnerChoiceDetail(B_LABEL, false, UNSEEN)).toBe('Ship pages without a developer');
    expect(winnerChoiceDetail(B_LABEL, false)).toBe('Ship pages without a developer');
  });
});

describe('archiveCopy', () => {
  it('names a winner it has no title for by its key', () => {
    expect(archiveCopy({ ...COMPLETED, winner: 'c' }, new Map()).description).toMatch(
      /^Do this once c is in your site's code/,
    );
  });
});
