import type { EventBatch, ManifestExperiment } from '@damascus/core';
import { inTraffic, pickVariant } from '@damascus/core';
import type { SiteSnapshot } from '../snapshot';

export interface ExposureIntent {
  readonly kind: 'exposure';
  readonly experimentId: string;
  readonly experimentKey: string;
  readonly period: number;
  readonly variant: string;
}

/** A conversion lands in the period D1 says is current, for a visitor exposed in it. */
export interface ConversionIntent {
  readonly kind: 'conversion';
  readonly experimentId: string;
  readonly goalId: string;
  readonly goalKey: string;
  readonly value: number;
  /** "every" goals add up; "once" goals keep the first conversion. */
  readonly isRepeatable: boolean;
}

export type Intent = ExposureIntent | ConversionIntent;

function runningExperiment(snapshot: SiteSnapshot, key: string): ManifestExperiment | undefined {
  return snapshot.manifest.experiments.find(
    (experiment) => experiment.key === key && experiment.status === 'running',
  );
}

/**
 * Whether the snapshot may be older than the page that sent the batch: an
 * exposure for a test it doesn't have running, for a later period than it
 * knows, or for a visitor outside the traffic share it knows (traffic can rise
 * without a new period), or a conversion for a goal it doesn't know.
 */
export function mayBeStale(snapshot: SiteSnapshot, batch: EventBatch): boolean {
  return batch.e.some((event) => {
    if (event.t === 'c') {
      return snapshot.goalIds[event.g] === undefined;
    }
    const experiment = runningExperiment(snapshot, event.k);
    return (
      experiment === undefined ||
      event.p > experiment.period ||
      !inTraffic(experiment.key, batch.v, experiment.traffic)
    );
  });
}

/**
 * Which events in a batch to store. An exposure must name a running test, its
 * current period and the variant this visitor really gets; anything else is a
 * stale tab or a forged event. Conversions go to every running test that
 * measures the goal, and the database drops them unless the visitor saw it.
 * Exposures come first, so a conversion listed before its exposure still finds it.
 */
export function planEvents(snapshot: SiteSnapshot, batch: EventBatch): Intent[] {
  const intents = batch.e.flatMap((event): Intent[] => {
    if (event.t === 'x') {
      const experiment = runningExperiment(snapshot, event.k);
      const experimentId = snapshot.experimentIds[event.k];
      const isGenuine =
        experiment !== undefined &&
        experimentId !== undefined &&
        event.p === experiment.period &&
        inTraffic(experiment.key, batch.v, experiment.traffic) &&
        pickVariant(experiment, batch.v) === event.b;
      return isGenuine
        ? [
            {
              kind: 'exposure',
              experimentId,
              experimentKey: event.k,
              period: event.p,
              variant: event.b,
            },
          ]
        : [];
    }
    const goal = snapshot.manifest.goals.find((item) => item.key === event.g);
    const goalId = snapshot.goalIds[event.g];
    if (!goal || !goalId) {
      return [];
    }
    return (snapshot.measuredBy[event.g] ?? []).flatMap((experimentKey): Intent[] => {
      const experiment = runningExperiment(snapshot, experimentKey);
      const experimentId = snapshot.experimentIds[experimentKey];
      if (!experiment || !experimentId) {
        return [];
      }
      return [
        {
          kind: 'conversion',
          experimentId,
          goalId,
          goalKey: goal.key,
          value: event.n ?? goal.value ?? 0,
          isRepeatable: goal.count === 'every',
        },
      ];
    });
  });
  return [
    ...intents.filter((intent) => intent.kind === 'exposure'),
    ...intents.filter((intent) => intent.kind === 'conversion'),
  ];
}

/**
 * Conversions per goal ID in a batch, for every goal the site has, whether
 * or not a running test measures it. Goals the site doesn't have are left out.
 */
export function tallyConversions(snapshot: SiteSnapshot, batch: EventBatch): Map<string, number> {
  const tallies = new Map<string, number>();
  for (const event of batch.e) {
    const goalId = event.t === 'c' ? snapshot.goalIds[event.g] : undefined;
    if (goalId !== undefined) {
      tallies.set(goalId, (tallies.get(goalId) ?? 0) + 1);
    }
  }
  return tallies;
}

const LOCAL_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Events must come from the site's own pages: its domain or a subdomain. A localhost site accepts local origins. */
export function isAllowedOrigin(origin: string | undefined, domain: string): boolean {
  if (!origin) {
    return false;
  }
  let host: string;
  try {
    host = new URL(origin).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (domain === 'localhost') {
    return LOCAL_HOSTS.has(host) || host.endsWith('.localhost');
  }
  return host === domain || host.endsWith(`.${domain}`);
}
