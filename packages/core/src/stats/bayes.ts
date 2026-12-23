/** Visitors and conversions for one variant. */
export interface Counts {
  readonly visitors: number;
  readonly conversions: number;
}

export interface Interval {
  readonly low: number;
  readonly high: number;
}

interface Posterior {
  readonly alpha: number;
  readonly beta: number;
}

/**
 * Points per variant across mean ± SPAN_SDS standard deviations of its
 * posterior, capped in total so eight variants stay well inside a Worker's
 * 10 ms CPU limit. Error against the exact formula stays near 1e-6.
 */
const MAX_POINTS_PER_VARIANT = 1_000;
const MAX_GRID_POINTS = 4_000;
const SPAN_SDS = 10;
/** Two-sided 95% normal quantile. */
export const Z_95 = 1.959963984540054;

/** Beta(conversions + 1, non-conversions + 1): a uniform prior updated with the results (Plan 09). */
function posterior({ visitors, conversions }: Counts): Posterior {
  const total = Math.max(0, Math.floor(visitors));
  const converted = Math.min(total, Math.max(0, Math.floor(conversions)));
  return { alpha: converted + 1, beta: total - converted + 1 };
}

function mean({ alpha, beta }: Posterior): number {
  return alpha / (alpha + beta);
}

function variance({ alpha, beta }: Posterior): number {
  const total = alpha + beta;
  return (alpha * beta) / (total * total * (total + 1));
}

/** One grid for all variants: dense where each posterior has its mass. */
function mergedGrid(posteriors: readonly Posterior[]): number[] {
  const perVariant = Math.min(
    MAX_POINTS_PER_VARIANT,
    Math.floor(MAX_GRID_POINTS / posteriors.length),
  );
  const points = posteriors.flatMap((item) => {
    const spread = SPAN_SDS * Math.sqrt(variance(item));
    const low = Math.max(0, mean(item) - spread);
    const high = Math.min(1, mean(item) + spread);
    return Array.from(
      { length: perVariant },
      (_, index) => low + ((high - low) * index) / (perVariant - 1),
    );
  });
  return [...new Set([0, 1, ...points])].sort((left, right) => left - right);
}

function logKernel(x: number, { alpha, beta }: Posterior): number {
  const left = alpha === 1 ? 0 : (alpha - 1) * Math.log(x);
  const right = beta === 1 ? 0 : (beta - 1) * Math.log(1 - x);
  return left + right;
}

function trapezoid(grid: readonly number[], values: readonly number[]): number {
  let area = 0;
  for (let index = 1; index < grid.length; index += 1) {
    area +=
      (((values[index] ?? 0) + (values[index - 1] ?? 0)) / 2) *
      ((grid[index] ?? 0) - (grid[index - 1] ?? 0));
  }
  return area;
}

/** The posterior density on the grid, normalized numerically so it integrates to 1. */
function density(grid: readonly number[], item: Posterior): number[] {
  const logs = grid.map((x) => logKernel(x, item));
  const peak = Math.max(...logs);
  const raw = logs.map((value) => Math.exp(value - peak));
  const area = trapezoid(grid, raw);
  return raw.map((value) => value / area);
}

function cumulative(grid: readonly number[], pdf: readonly number[]): number[] {
  let running = 0;
  const cdf = pdf.map((value, index) => {
    if (index > 0) {
      running +=
        ((value + (pdf[index - 1] ?? 0)) / 2) * ((grid[index] ?? 0) - (grid[index - 1] ?? 0));
    }
    return running;
  });
  return cdf.map((value) => value / running);
}

/**
 * Each variant's chance of having the highest conversion rate. Integrates
 * f_i(x) · Π F_j(x) over a merged grid: exact enough (within 1e-3) and quick
 * enough for a Worker's CPU limit, where Monte Carlo is not.
 */
export function chanceToBeBest(variants: readonly Counts[]): number[] {
  if (variants.length <= 1) {
    return variants.map(() => 1);
  }
  const posteriors = variants.map(posterior);
  const grid = mergedGrid(posteriors);
  const pdfs = posteriors.map((item) => density(grid, item));
  const cdfs = pdfs.map((pdf) => cumulative(grid, pdf));
  const raw = pdfs.map((pdf, i) => {
    const integrand = pdf.map((value, point) =>
      cdfs.reduce((product, cdf, j) => (j === i ? product : product * (cdf[point] ?? 0)), value),
    );
    return trapezoid(grid, integrand);
  });
  const total = raw.reduce((sum, value) => sum + value, 0);
  return raw.map((value) => value / total);
}

/** P(variant's rate > control's rate). */
export function chanceToBeatControl(control: Counts, variant: Counts): number {
  return chanceToBeBest([control, variant])[1] ?? 0;
}

/**
 * A 95% interval for the relative uplift (variant / control − 1), using the
 * normal approximation of the log ratio of the two posteriors.
 */
export function upliftInterval(control: Counts, variant: Counts): Interval {
  const a = posterior(control);
  const b = posterior(variant);
  const center = Math.log(mean(b)) - Math.log(mean(a));
  const spread = Z_95 * Math.sqrt(variance(b) / mean(b) ** 2 + variance(a) / mean(a) ** 2);
  return { low: Math.exp(center - spread) - 1, high: Math.exp(center + spread) - 1 };
}
