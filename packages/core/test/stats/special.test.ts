import { describe, expect, it } from 'vitest';
import { chiSquareSurvival, lbeta, lgamma, regularizedGammaQ } from '../../src/stats/special';

describe('lgamma', () => {
  // Reference values from Python's math.lgamma.
  it.each([
    [0.5, 0.5723649429247004],
    [1, 0],
    [2, 0],
    [3, Math.LN2],
    [10, 12.801827480081467],
    [100, 359.1342053695754],
    [1000.5, 5908.674175848678],
    [0.1, 2.2527126517342055],
    [0.001, 6.907178885383854],
    [25.25, 55.58568604486943],
    [171.5, 709.1431630309282],
    [100000.5, 1051293.4654351394],
  ])('lgamma(%d) = %d', (x, expected) => {
    expect(lgamma(x)).toBeCloseTo(expected, 9);
  });
});

describe('lbeta', () => {
  it('matches the beta function', () => {
    expect(lbeta(1, 1)).toBeCloseTo(0, 12);
    expect(lbeta(2, 3)).toBeCloseTo(Math.log(1 / 12), 12);
  });
});

describe('regularizedGammaQ', () => {
  it('equals exp(-x) when a is 1', () => {
    for (const x of [0.1, 1, 2.5, 10]) {
      expect(regularizedGammaQ(1, x)).toBeCloseTo(Math.exp(-x), 12);
    }
  });

  it('is 1 at zero', () => {
    expect(regularizedGammaQ(3, 0)).toBe(1);
  });
});

describe('chiSquareSurvival', () => {
  // Critical values from chi-square tables.
  it.each([
    [3.841458820694124, 1, 0.05],
    [10.827566170662733, 1, 0.001],
    [5.991464547107979, 2, 0.05],
    [7.814727903251179, 3, 0.05],
    [18.307038053275146, 10, 0.05],
    [4, 1, 0.04550026389635842],
  ])('P(X > %d | df %d) = %d', (x, df, p) => {
    expect(chiSquareSurvival(x, df)).toBeCloseTo(p, 9);
  });
});
