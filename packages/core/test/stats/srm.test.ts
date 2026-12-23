import { describe, expect, it } from 'vitest';
import { srm } from '../../src/stats/srm';

describe('srm', () => {
  it('finds no mismatch in an even split', () => {
    const result = srm([5_000, 5_000], [50, 50]);
    expect(result).toMatchObject({ chiSquare: 0, pValue: 1, mismatch: false });
    expect(result.shares).toEqual([0.5, 0.5]);
  });

  it('accepts a split that is off by chance', () => {
    expect(srm([9_214, 9_188], [50, 50]).mismatch).toBe(false);
  });

  it('flags a split that is off by more than chance', () => {
    const result = srm([10_000, 9_500], [50, 50]);
    expect(result.pValue).toBeLessThan(0.001);
    expect(result.mismatch).toBe(true);
  });

  it('computes the chi-square statistic and p-value', () => {
    const result = srm([60, 40], [50, 50]);
    expect(result.chiSquare).toBeCloseTo(4, 9);
    expect(result.pValue).toBeCloseTo(0.04550026389635842, 9);
  });

  it('respects unequal weights', () => {
    expect(srm([8_000, 2_000], [80, 20]).mismatch).toBe(false);
    expect(srm([5_000, 5_000], [80, 20]).mismatch).toBe(true);
  });

  it('waits for enough visitors before judging', () => {
    expect(srm([0, 0], [50, 50])).toMatchObject({ pValue: 1, mismatch: false });
    expect(srm([7, 1], [50, 50]).mismatch).toBe(false);
  });

  it('flags visitors in a variant that should get none', () => {
    expect(srm([500, 500, 20], [50, 50, 0]).mismatch).toBe(true);
  });
});
