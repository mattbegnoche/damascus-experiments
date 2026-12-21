import type { ExposureEvent, GoalDefinition } from '@damascus/core';
import { MAX_CONVERSION_VALUE } from '@damascus/core';
import { createSender } from './send';
import { loadSeen, saveSeen, withConversion, withExposure } from './store';

export interface Tracker {
  /** Sends the exposures this browser hasn't sent yet. */
  readonly expose: (exposures: readonly ExposureEvent[]) => void;
  /** Sends a conversion, unless a once-only goal already counted since the latest exposure. */
  readonly fire: (goal: GoalDefinition, value?: number) => void;
  readonly flush: () => void;
  readonly stop: () => void;
}

/** A value the Worker accepts, or none: one bad value would void the whole batch. */
function cleanValue(value: unknown): number | undefined {
  return typeof value === 'number' && value >= 0 && value <= MAX_CONVERSION_VALUE
    ? value
    : undefined;
}

export function createTracker(endpoint: string, site: string, vid: string): Tracker {
  const sender = createSender(endpoint, site, vid);
  let seen = loadSeen(vid);
  let isStopped = false;

  return {
    expose: (exposures) => {
      for (const exposure of exposures) {
        const id = `${exposure.k}:${exposure.p}`;
        if (isStopped || seen.x.includes(id)) {
          continue;
        }
        seen = withExposure(seen, id);
        saveSeen(seen);
        sender.add(exposure);
      }
    },
    fire: (goal, value) => {
      const isOnce = goal.count === 'once';
      if (isStopped || (isOnce && seen.c.includes(goal.key))) {
        return;
      }
      if (isOnce) {
        seen = withConversion(seen, goal.key);
        saveSeen(seen);
      }
      const n = cleanValue(value);
      sender.add(n === undefined ? { t: 'c', g: goal.key } : { t: 'c', g: goal.key, n });
    },
    flush: sender.flush,
    stop: () => {
      isStopped = true;
      sender.clear();
    },
  };
}
