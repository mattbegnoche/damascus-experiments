import { describe, expect, it } from 'vitest';
import { chanceToBeatControl, chanceToBeBest, upliftInterval } from '../../src/stats/bayes';
import { lbeta } from '../../src/stats/special';

interface Counts {
  visitors: number;
  conversions: number;
}

interface CpuUsage {
  user: number;
  system: number;
}

// Core's tests leave out Node's types, since core also runs on edge runtimes.
declare const process: { cpuUsage(since?: CpuUsage): CpuUsage };

/**
 * A generous cap on the CPU time for one call, for catching an algorithm that
 * grows with the visitors or variants. Workers' free plan allows 10 ms of CPU
 * per request; the cap leaves room for coverage instrumentation and CI's
 * slower cores.
 */
const CPU_BUDGET_MS = 50;
const TIMED_RUNS = 5;

/**
 * The fastest of a few runs, in milliseconds of CPU time. Workers limit CPU
 * time, not wall time, and CI runs every package's tests at once on a few
 * cores, so wall time there mostly measures the wait for a core.
 */
function fastestCpuMs(run: () => void): number {
  run();
  const times = Array.from({ length: TIMED_RUNS }, () => {
    const before = process.cpuUsage();
    run();
    const { user, system } = process.cpuUsage(before);
    return (user + system) / 1000;
  });
  return Math.min(...times);
}

/** Evan Miller's exact P(B > A) for Beta posteriors with a uniform prior. */
function exactChanceToBeat(a: Counts, b: Counts): number {
  const alphaA = a.conversions + 1;
  const betaA = a.visitors - a.conversions + 1;
  const alphaB = b.conversions + 1;
  const betaB = b.visitors - b.conversions + 1;
  let total = 0;
  for (let i = 0; i < alphaB; i += 1) {
    total += Math.exp(
      lbeta(alphaA + i, betaA + betaB) -
        Math.log(betaB + i) -
        lbeta(1 + i, betaB) -
        lbeta(alphaA, betaA),
    );
  }
  return total;
}

/** An independent check for three or more variants: a fine uniform grid over [0, 1]. */
function fineGridChanceToBeBest(variants: readonly Counts[], steps = 200_000): number[] {
  const xs = Array.from({ length: steps + 1 }, (_, index) => index / steps);
  const pdfs = variants.map(({ visitors, conversions }) => {
    const alpha = conversions + 1;
    const beta = visitors - conversions + 1;
    const norm = lbeta(alpha, beta);
    return xs.map((x) => {
      if ((x === 0 && alpha > 1) || (x === 1 && beta > 1)) {
        return 0;
      }
      const left = alpha === 1 ? 0 : (alpha - 1) * Math.log(x);
      const right = beta === 1 ? 0 : (beta - 1) * Math.log(1 - x);
      return Math.exp(left + right - norm);
    });
  });
  const cdfs = pdfs.map((pdf) => {
    let running = 0;
    return pdf.map((value, index) => {
      if (index > 0) {
        running += ((value + (pdf[index - 1] ?? 0)) / 2) * (1 / steps);
      }
      return running;
    });
  });
  return variants.map((_, i) => {
    let total = 0;
    for (let index = 1; index <= steps; index += 1) {
      const at = (k: number) =>
        (pdfs[i]?.[k] ?? 0) *
        cdfs.reduce((product, cdf, j) => (j === i ? product : product * (cdf[k] ?? 0)), 1);
      total += ((at(index) + at(index - 1)) / 2) * (1 / steps);
    }
    return total;
  });
}

describe('chanceToBeatControl', () => {
  it.each([
    [
      { visitors: 100, conversions: 5 },
      { visitors: 100, conversions: 10 },
    ],
    [
      { visitors: 9_214, conversions: 377 },
      { visitors: 9_188, conversions: 449 },
    ],
    [
      { visitors: 3_061, conversions: 147 },
      { visitors: 3_059, conversions: 150 },
    ],
    [
      { visitors: 100_000, conversions: 3_000 },
      { visitors: 100_000, conversions: 3_150 },
    ],
    [
      { visitors: 1_000, conversions: 200 },
      { visitors: 1_000, conversions: 150 },
    ],
    [
      { visitors: 50, conversions: 0 },
      { visitors: 50, conversions: 1 },
    ],
    [
      { visitors: 0, conversions: 0 },
      { visitors: 20, conversions: 3 },
    ],
  ])('matches the exact formula for %o vs %o', (control, variant) => {
    expect(
      Math.abs(chanceToBeatControl(control, variant) - exactChanceToBeat(control, variant)),
    ).toBeLessThan(1e-3);
  });

  it('is one half for identical results', () => {
    const counts = { visitors: 1_000, conversions: 50 };
    expect(chanceToBeatControl(counts, counts)).toBeCloseTo(0.5, 6);
  });

  it('treats more conversions than visitors as every visitor converting', () => {
    const control = { visitors: 100, conversions: 10 };
    expect(chanceToBeatControl(control, { visitors: 100, conversions: 500 })).toBeCloseTo(
      chanceToBeatControl(control, { visitors: 100, conversions: 100 }),
      9,
    );
  });
});

describe('chanceToBeBest', () => {
  it('adds up to one', () => {
    const chances = chanceToBeBest([
      { visitors: 5_000, conversions: 200 },
      { visitors: 5_000, conversions: 230 },
      { visitors: 5_000, conversions: 215 },
    ]);
    expect(chances.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 9);
  });

  it('splits evenly between identical variants', () => {
    const counts = { visitors: 2_000, conversions: 80 };
    for (const chance of chanceToBeBest([counts, counts, counts])) {
      expect(chance).toBeCloseTo(1 / 3, 4);
    }
  });

  it('agrees with chance to beat control for two variants', () => {
    const control = { visitors: 9_214, conversions: 377 };
    const variant = { visitors: 9_188, conversions: 449 };
    expect(chanceToBeBest([control, variant])[1]).toBeCloseTo(
      chanceToBeatControl(control, variant),
      9,
    );
  });

  it('matches a fine-grid integration for three variants', () => {
    const variants = [
      { visitors: 4_000, conversions: 160 },
      { visitors: 4_000, conversions: 185 },
      { visitors: 4_000, conversions: 175 },
    ];
    const expected = fineGridChanceToBeBest(variants);
    chanceToBeBest(variants).forEach((chance, index) => {
      expect(Math.abs(chance - (expected[index] ?? 0))).toBeLessThan(1e-3);
    });
  });

  it('returns an empty list for no variants and certainty for one', () => {
    expect(chanceToBeBest([])).toEqual([]);
    expect(chanceToBeBest([{ visitors: 10, conversions: 1 }])).toEqual([1]);
  });

  it('stays fast enough for a Worker request with eight large variants', () => {
    const variants = Array.from({ length: 8 }, (_, index) => ({
      visitors: 500_000,
      conversions: 20_000 + index * 150,
    }));
    expect(fastestCpuMs(() => chanceToBeBest(variants))).toBeLessThan(CPU_BUDGET_MS);
  });
});

describe('upliftInterval', () => {
  it('contains the observed uplift and narrows with more data', () => {
    const small = upliftInterval(
      { visitors: 1_000, conversions: 40 },
      { visitors: 1_000, conversions: 48 },
    );
    const large = upliftInterval(
      { visitors: 100_000, conversions: 4_000 },
      { visitors: 100_000, conversions: 4_800 },
    );
    expect(large.low).toBeLessThan(0.2);
    expect(large.high).toBeGreaterThan(0.2);
    expect(large.high - large.low).toBeLessThan(small.high - small.low);
  });

  it('is centred near zero for identical results', () => {
    const counts = { visitors: 50_000, conversions: 2_000 };
    const interval = upliftInterval(counts, counts);
    expect(interval.low).toBeLessThan(0);
    expect(interval.high).toBeGreaterThan(0);
    expect(Math.abs(interval.low + interval.high)).toBeLessThan(0.01);
  });
});
