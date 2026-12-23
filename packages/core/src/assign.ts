import { CONTROL_KEY } from './constants';
import { murmur3 } from './hash';
import { KEY_PATTERN, VARIANT_KEY_PATTERN } from './patterns';
import type { RuleContext } from './rules';
import { matches } from './rules';
import type { Audience } from './schema/audience';

/** Visitors are hashed into this many buckets (0 to 9,999). */
export const BUCKETS = 10_000;

export { CONTROL_KEY };

export interface WeightedVariant {
  readonly key: string;
  readonly weight: number;
}

/** The parts of an experiment that decide who gets which variant. */
export interface AssignableExperiment {
  readonly key: string;
  /** Share of matching visitors in the test, 0 to 100. */
  readonly traffic: number;
  readonly variants: readonly WeightedVariant[];
  readonly audience?: Audience | null;
}

/**
 * Whether a visitor falls inside an experiment's traffic share. The roll only
 * depends on the visitor and the experiment, so raising traffic only adds
 * visitors: nobody who was already in the test switches variants.
 */
export function inTraffic(key: string, vid: string, traffic: number): boolean {
  const roll = murmur3(`${vid}:${key}`) % BUCKETS;
  return roll < traffic * (BUCKETS / 100);
}

function pickByWeight(variants: readonly WeightedVariant[], bucket: number): string {
  const total = variants.reduce((sum, variant) => sum + Math.max(0, variant.weight), 0);
  if (total <= 0) {
    return variants[0]?.key ?? CONTROL_KEY;
  }
  let cumulative = 0;
  for (const variant of variants) {
    cumulative += Math.max(0, variant.weight);
    if (bucket < Math.floor((cumulative * BUCKETS) / total)) {
      return variant.key;
    }
  }
  return variants.at(-1)?.key ?? CONTROL_KEY;
}

/**
 * The variant a visitor gets, ignoring traffic and audience. Deterministic:
 * the same visitor gets the same variant on every server, every time. The
 * Worker uses it to check the variant a browser reports.
 */
export function pickVariant(experiment: AssignableExperiment, vid: string): string {
  const split = murmur3(`${experiment.key}:${vid}`) % BUCKETS;
  return pickByWeight(experiment.variants, split);
}

/**
 * Plan 09's assignment: traffic roll, then audience rules, then a second,
 * independent roll for the split. Returns null when the visitor is not in the
 * test (they see control and are not counted).
 */
export function assign(
  experiment: AssignableExperiment,
  vid: string,
  ctx: RuleContext,
): string | null {
  if (!inTraffic(experiment.key, vid, experiment.traffic)) {
    return null;
  }
  if (!matches(experiment.audience, ctx)) {
    return null;
  }
  return pickVariant(experiment, vid);
}

/**
 * Forced variants from `?dx_force=homepage-hero:b,pricing:a`. Forced views are
 * for previews and QA and are never counted. Malformed pairs are ignored.
 */
export function parseForce(input: string | URLSearchParams): Record<string, string> {
  const params = typeof input === 'string' ? new URLSearchParams(input) : input;
  const raw = params.get('dx_force');
  if (!raw) {
    return {};
  }
  const pairs = raw
    .split(',')
    .map((pair) => pair.split(':'))
    .filter(
      (parts): parts is [string, string] =>
        parts.length === 2 &&
        KEY_PATTERN.test(parts[0] ?? '') &&
        VARIANT_KEY_PATTERN.test(parts[1] ?? ''),
    );
  return Object.fromEntries(pairs);
}
