import type { GoalDefinition, Manifest } from '@damascus/core';
import { report } from './debug';
import { clickedGoals, goalsForPage, isGoalType, submitForm } from './goals';
import { readExposures } from './markers';
import { createPageTimers } from './page-timers';
import type { Tracker } from './tracker';
import { createTracker } from './tracker';

export interface RuntimeOptions {
  /** The site key, `site_…`. */
  readonly site: string;
  /** The Worker's URL, without a trailing slash. */
  readonly endpoint: string;
}

export interface Runtime {
  /** Counts the page now showing: call after each client-side navigation. */
  readonly scan: () => void;
  /** Counts exposures for test markers that arrived after the page was counted. */
  readonly expose: () => void;
  readonly convert: (event: string, value?: number) => void;
  readonly stop: () => void;
}

interface PrivacyNavigator extends Navigator {
  readonly globalPrivacyControl?: boolean;
}

/** convert() calls kept while the manifest loads. */
const MAX_WAITING = 50;

async function loadManifest(endpoint: string, site: string): Promise<Partial<Manifest>> {
  const response = await fetch(`${endpoint}/config/${encodeURIComponent(site)}`);
  if (!response.ok) {
    throw new Error(`/config answered ${response.status}`);
  }
  return (await response.json()) as Partial<Manifest>;
}

function listen(
  signal: AbortSignal,
  tracker: Tracker,
  pageGoals: () => readonly GoalDefinition[],
  onScroll: () => void,
): void {
  const on = (target: EventTarget, type: string, listener: (event: Event) => void): void =>
    target.addEventListener(type, listener, { capture: true, passive: true, signal });
  on(document, 'click', ({ target }) => {
    if (target instanceof Element) {
      for (const goal of clickedGoals(target, pageGoals())) {
        tracker.fire(goal);
      }
    }
  });
  on(document, 'submit', ({ target }) => {
    if (target instanceof HTMLFormElement) {
      submitForm(target, pageGoals(), (goal) => tracker.fire(goal));
    }
  });
  on(document, 'scroll', onScroll);
  on(document, 'visibilitychange', () => document.visibilityState === 'hidden' && tracker.flush());
  on(window, 'pagehide', tracker.flush);
}

/**
 * Tracking for one visitor on one page load. Nothing happens until the site's
 * manifest arrives; if it doesn't, or the visitor has Global Privacy Control on
 * and the site honors it, nothing is sent at all.
 */
export function createRuntime({ site, endpoint }: RuntimeOptions, vid: string): Runtime {
  const controller = new AbortController();
  const tracker = createTracker(endpoint, site, vid);
  const timers = createPageTimers((goal) => tracker.fire(goal));
  let goals: readonly GoalDefinition[] | undefined;
  let pageGoals: readonly GoalDefinition[] = [];
  let waiting: ReadonlyArray<readonly [string, number | undefined]> = [];

  const expose = (): void => {
    if (goals !== undefined && !controller.signal.aborted) {
      tracker.expose(readExposures());
    }
  };

  const scan = (): void => {
    if (goals === undefined || controller.signal.aborted) {
      return;
    }
    expose();
    pageGoals = goalsForPage(goals, location.href);
    for (const goal of pageGoals.filter(isGoalType('pageview'))) {
      tracker.fire(goal);
    }
    timers.start(pageGoals);
    report(
      'page goals',
      pageGoals.map((goal) => goal.key),
    );
  };

  const convert = (event: string, value?: number): void => {
    if (goals === undefined) {
      waiting = [...waiting, [event, value] as const].slice(-MAX_WAITING);
      return;
    }
    const matched = goals.filter((goal) => goal.type === 'code' && goal.settings.event === event);
    if (matched.length === 0) {
      report('no goal listens for', event);
    }
    for (const goal of matched) {
      tracker.fire(goal, value);
    }
  };

  const stop = (): void => {
    controller.abort();
    timers.stop();
    tracker.stop();
  };

  const start = (manifest: Partial<Manifest>): void => {
    if (controller.signal.aborted) {
      return;
    }
    if (manifest.settings?.gpc && (navigator as PrivacyNavigator).globalPrivacyControl) {
      report('Global Privacy Control is on: nothing is sent');
      stop();
      return;
    }
    goals = Array.isArray(manifest.goals) ? manifest.goals : [];
    listen(controller.signal, tracker, () => pageGoals, timers.checkScroll);
    scan();
    const queued = waiting;
    waiting = [];
    for (const [event, value] of queued) {
      convert(event, value);
    }
  };

  loadManifest(endpoint, site)
    .then(start)
    .catch((error: unknown) => report('stopped: nothing is sent', error));

  return { scan, expose, convert, stop };
}
