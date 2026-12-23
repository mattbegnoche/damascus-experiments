import type { GoalDefinition, GoalType } from '@damascus/core';
import { pageMatches } from '@damascus/core';
import { report } from './debug';

export type GoalOf<T extends GoalType> = Extract<GoalDefinition, { type: T }>;

/** Webflow shows this element after a form posts successfully. */
const WEBFLOW_SUCCESS = '.w-form-done';
const SUCCESS_CHECK_MS = 250;
const SUCCESS_CHECKS = 60;

export function isGoalType<T extends GoalType>(
  type: T,
): (goal: GoalDefinition) => goal is GoalOf<T> {
  return (goal): goal is GoalOf<T> => goal.type === type;
}

/** The goals that apply to a page. Code goals apply everywhere. */
export function goalsForPage(goals: readonly GoalDefinition[], url: string): GoalDefinition[] {
  return goals.filter((goal) => goal.type === 'code' || pageMatches(goal.settings.page, url));
}

/**
 * Whether an element is, or sits inside, a goal's target: its selector, or an
 * element whose `data-dx-goal` or `dx-goal` attribute (Webflow custom
 * attributes) names the goal. A bad selector matches nothing.
 */
export function isGoalTarget(element: Element, key: string, selector?: string): boolean {
  try {
    return element.closest(selector ?? `[data-dx-goal="${key}"],[dx-goal="${key}"]`) !== null;
  } catch (error) {
    report('bad goal selector', error);
    return false;
  }
}

/** The click goals a click on this element counts for. */
export function clickedGoals(target: Element, goals: readonly GoalDefinition[]): GoalOf<'click'>[] {
  return goals
    .filter(isGoalType('click'))
    .filter((goal) => isGoalTarget(target, goal.key, goal.settings.selector));
}

/**
 * Counts a form submission for its submit goals. With `successOnly`, a Webflow
 * form counts once its success message shows; other forms count when the
 * browser submits them, after its own validation passes.
 */
export function submitForm(
  form: HTMLFormElement,
  goals: readonly GoalDefinition[],
  fire: (goal: GoalDefinition) => void,
): void {
  for (const goal of goals.filter(isGoalType('submit'))) {
    if (!isGoalTarget(form, goal.key, goal.settings.selector)) {
      continue;
    }
    const success = goal.settings.successOnly
      ? form.closest('.w-form')?.querySelector(WEBFLOW_SUCCESS)
      : null;
    if (success) {
      whenShown(success, () => fire(goal));
    } else {
      fire(goal);
    }
  }
}

/** Calls back once an element shows, checking four times a second for 15 seconds. */
export function whenShown(element: Element, callback: () => void): void {
  let checks = 0;
  const timer = setInterval(() => {
    checks += 1;
    const isShown = getComputedStyle(element).display !== 'none';
    if (isShown) {
      callback();
    }
    if (isShown || checks >= SUCCESS_CHECKS) {
      clearInterval(timer);
    }
  }, SUCCESS_CHECK_MS);
}
