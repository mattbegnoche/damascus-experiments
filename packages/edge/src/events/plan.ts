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

export interface ConversionIntent {
  readonly kind: 'conversion';
  readonly experimentId: string;
  readonly period: number;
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
 * Which events in a batch to store. An exposure must name a running test, its
 * current period and the variant this visitor really gets; anything else is a
 * stale tab or a forged event. Conversions go to every running test that
 * measures the goal, and the database drops them unless the visitor saw it.
 */
export function planEvents(snapshot: SiteSnapshot, batch: EventBatch): Intent[] {
  return batch.e.flatMap((event): Intent[] => {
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
          period: experiment.period,
          goalId,
          goalKey: goal.key,
          value: event.n ?? goal.value ?? 0,
          isRepeatable: goal.count === 'every',
        },
      ];
    });
  });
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
