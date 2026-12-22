import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/stats/analyze';

const startedAt = '2026-12-01T00:00:00Z';
const now = Date.parse('2026-12-15T00:00:00Z');

describe('analyze', () => {
  it('reports rates, uplift, chance to beat control, health and the verdict', () => {
    const result = analyze({
      variants: [
        { key: 'a', weight: 50, visitors: 9_214, conversions: 377 },
        { key: 'b', weight: 50, visitors: 9_188, conversions: 449 },
      ],
      startedAt,
      now,
    });
    const [control, variant] = result.variants;
    expect(control).toMatchObject({
      key: 'a',
      uplift: null,
      upliftInterval: null,
      chanceToBeatControl: null,
    });
    expect(control?.rate).toBeCloseTo(377 / 9_214, 12);
    expect(variant?.uplift).toBeCloseTo(449 / 9_188 / (377 / 9_214) - 1, 12);
    expect(variant?.chanceToBeatControl).toBeGreaterThan(0.99);
    expect(variant?.upliftInterval?.low).toBeGreaterThan(0);
    expect(result.srm.mismatch).toBe(false);
    expect(result.verdict.status).toBe('winner');
  });

  it('leaves rates and uplift empty when there is nothing to divide by', () => {
    const result = analyze({
      variants: [
        { key: 'a', weight: 50, visitors: 0, conversions: 0 },
        { key: 'b', weight: 50, visitors: 10, conversions: 1 },
      ],
      startedAt,
      now,
    });
    expect(result.variants[0]?.rate).toBeNull();
    expect(result.variants[1]?.uplift).toBeNull();
  });

  it('adds chance to be best for three or more variants', () => {
    const result = analyze({
      variants: [
        { key: 'a', weight: 34, visitors: 1_000, conversions: 40 },
        { key: 'b', weight: 33, visitors: 1_000, conversions: 45 },
        { key: 'c', weight: 33, visitors: 1_000, conversions: 50 },
      ],
      startedAt,
      now,
    });
    const chances = result.variants.map((variant) => variant.chanceToBeBest ?? 0);
    expect(chances.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 9);
  });

  it('leaves a variant at 0% out of the comparison and the verdict', () => {
    const result = analyze({
      variants: [
        { key: 'a', weight: 50, visitors: 20_000, conversions: 1_000 },
        { key: 'b', weight: 50, visitors: 20_000, conversions: 1_300 },
        { key: 'c', weight: 0, visitors: 0, conversions: 0 },
      ],
      startedAt,
      now,
    });
    expect(result.verdict).toMatchObject({
      status: 'winner',
      leader: 'b',
      minConversions: 1_000,
      shouldStop: true,
    });
    expect(result.variants[2]).toMatchObject({
      key: 'c',
      chanceToBeatControl: null,
      chanceToBeBest: null,
      upliftInterval: null,
    });
    expect(result.variants[1]?.chanceToBeatControl).toBeGreaterThan(0.99);
    expect(result.variants.every((variant) => variant.chanceToBeBest === null)).toBe(true);
    expect(result.srm.mismatch).toBe(false);
  });

  it('keeps control in the comparison even at 0%', () => {
    const result = analyze({
      variants: [
        { key: 'a', weight: 0, visitors: 0, conversions: 0 },
        { key: 'b', weight: 100, visitors: 5_000, conversions: 400 },
      ],
      startedAt,
      now,
    });
    expect(result.verdict.status).toBe('waiting');
    expect(result.variants[1]?.chanceToBeatControl).not.toBeNull();
  });

  it('leaves chance to be best out for two variants', () => {
    const result = analyze({
      variants: [
        { key: 'a', weight: 50, visitors: 100, conversions: 4 },
        { key: 'b', weight: 50, visitors: 100, conversions: 5 },
      ],
      startedAt,
      now,
    });
    expect(result.variants.every((variant) => variant.chanceToBeBest === null)).toBe(true);
  });
});
