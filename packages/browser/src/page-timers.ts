import type { GoalDefinition } from '@damascus/core';
import type { GoalOf } from './goals';
import { isGoalType } from './goals';

const SECOND_MS = 1_000;
/** A pixel of slack, so rounding never keeps a visitor short of 100%. */
const ROUNDING_SLACK_PX = 1;

export interface PageTimers {
  /** Starts a page view's scroll-depth and time-on-page goals. */
  readonly start: (goals: readonly GoalDefinition[]) => void;
  readonly checkScroll: () => void;
  readonly stop: () => void;
}

function split<T>(items: readonly T[], isDue: (item: T) => boolean): readonly [T[], T[]] {
  return [items.filter(isDue), items.filter((item) => !isDue(item))];
}

/** How much of the page the visitor has seen, as a percentage of its height. */
export function scrollDepth(): number {
  const seen = window.scrollY + window.innerHeight + ROUNDING_SLACK_PX;
  return (seen / Math.max(document.documentElement.scrollHeight, 1)) * 100;
}

/**
 * Scroll and time goals for the page view in progress, each counted at most
 * once per page view. Active time counts only while the tab is visible.
 */
export function createPageTimers(fire: (goal: GoalDefinition) => void): PageTimers {
  let scrollGoals: readonly GoalOf<'scroll'>[] = [];
  let clock: ReturnType<typeof setInterval> | undefined;

  const checkScroll = (): void => {
    if (scrollGoals.length === 0) {
      return;
    }
    const depth = scrollDepth();
    const [due, rest] = split(scrollGoals, (goal) => depth >= goal.settings.depth);
    scrollGoals = rest;
    for (const goal of due) {
      fire(goal);
    }
  };

  const startClock = (timeGoals: readonly GoalOf<'time'>[]): void => {
    clearInterval(clock);
    if (timeGoals.length === 0) {
      return;
    }
    let pending = timeGoals;
    let activeSeconds = 0;
    const startedAt = Date.now();
    clock = setInterval(() => {
      activeSeconds += document.visibilityState === 'visible' ? 1 : 0;
      const totalSeconds = (Date.now() - startedAt) / SECOND_MS;
      const [due, rest] = split(pending, (goal) => {
        const elapsed = goal.settings.activeOnly ? activeSeconds : totalSeconds;
        return elapsed >= goal.settings.seconds;
      });
      pending = rest;
      for (const goal of due) {
        fire(goal);
      }
      if (pending.length === 0) {
        clearInterval(clock);
      }
    }, SECOND_MS);
  };

  return {
    start: (goals) => {
      scrollGoals = goals.filter(isGoalType('scroll'));
      checkScroll();
      startClock(goals.filter(isGoalType('time')));
    },
    checkScroll,
    stop: () => {
      scrollGoals = [];
      clearInterval(clock);
    },
  };
}
