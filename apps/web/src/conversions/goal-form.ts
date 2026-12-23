import type { GoalInput, GoalType, PageMatch } from '@damascus/core';
import { goalInputSchema, type SCROLL_DEPTHS } from '@damascus/core/schema';
import type { IconName } from '@damascus/ui/icons';
import type { Experiment, Goal } from '../api/schemas';

export type ScrollDepth = (typeof SCROLL_DEPTHS)[number];
export type GoalCount = GoalInput['count'];

/** A goal as its editor holds it: every type's settings at once, numbers as typed. */
export interface GoalDraft {
  readonly name: string;
  readonly key: string;
  readonly type: GoalType;
  /** Clicks and submits; empty means the goal key's attribute alone. */
  readonly selector: string;
  readonly successOnly: boolean;
  readonly page: PageMatch;
  readonly depth: ScrollDepth;
  readonly seconds: string;
  readonly activeOnly: boolean;
  readonly event: string;
  readonly count: GoalCount;
  readonly value: string;
}

export type DraftField = 'name' | 'key' | 'selector' | 'path' | 'seconds' | 'event' | 'value';
export type DraftErrors = Partial<Record<DraftField, string>>;

export type DraftResult =
  | { readonly ok: true; readonly input: GoalInput }
  | { readonly ok: false; readonly errors: DraftErrors };

export const GOAL_TYPE_LABELS: Readonly<Record<GoalType, string>> = {
  click: 'Click',
  submit: 'Submit (Form)',
  pageview: 'Page view',
  scroll: 'Scroll depth',
  time: 'Time on page',
  code: 'Programmatic',
};

export const GOAL_TYPE_DESCRIPTIONS: Readonly<Record<GoalType, string>> = {
  click: 'Fires when a visitor clicks an element.',
  submit: 'Fires when a visitor submits a form.',
  pageview: 'Fires when a visitor reaches a page.',
  scroll: 'Fires when a visitor scrolls past a point.',
  time: 'Fires after a visitor stays a set time.',
  code: 'Fires from your own code.',
};

export const GOAL_TYPE_ICONS: Readonly<Record<GoalType, IconName>> = {
  click: 'click',
  submit: 'form',
  pageview: 'eye',
  scroll: 'mouse',
  time: 'clock',
  code: 'code',
};

const ALL_PAGES: PageMatch = { match: 'all', path: '/', ignoreQuery: true };
const KEY_MAX_LENGTH = 63;
const DEFAULT_SECONDS = '60';
const DEFAULT_DEPTH: ScrollDepth = 75;

const MESSAGES = {
  path: 'Enter a path, such as /thank-you.',
  pathLength: 'Use at most 512 characters.',
  selector: 'Use at most 500 characters.',
  seconds: 'Use a whole number of seconds from 1 to 3,600.',
  event: 'Give the event a name.',
  value: 'Use a number from 0 to 1,000,000,000, or leave it empty.',
} as const;

export const NEW_DRAFT: GoalDraft = {
  name: '',
  key: '',
  type: 'click',
  selector: '',
  successOnly: true,
  page: ALL_PAGES,
  depth: DEFAULT_DEPTH,
  seconds: DEFAULT_SECONDS,
  activeOnly: true,
  event: '',
  count: 'once',
  value: '',
};

/** A key for a new goal: the name in lowercase letters and digits, joined by dashes. */
export function keyFromName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, KEY_MAX_LENGTH)
    .replace(/-+$/, '');
}

function settingsDraft(goal: Goal): Partial<GoalDraft> {
  switch (goal.type) {
    case 'click':
      return { selector: goal.settings.selector ?? '', page: goal.settings.page };
    case 'submit':
      return {
        selector: goal.settings.selector ?? '',
        successOnly: goal.settings.successOnly,
        page: goal.settings.page,
      };
    case 'pageview':
      return { page: goal.settings.page };
    case 'scroll':
      return { depth: goal.settings.depth, page: goal.settings.page };
    case 'time':
      return {
        seconds: String(goal.settings.seconds),
        activeOnly: goal.settings.activeOnly,
        page: goal.settings.page,
      };
    case 'code':
      return { event: goal.settings.event };
  }
}

/** The editor's copy of a saved goal, or a new click goal. */
export function draftFromGoal(goal?: Goal): GoalDraft {
  if (!goal) {
    return NEW_DRAFT;
  }
  return {
    ...NEW_DRAFT,
    name: goal.name,
    key: goal.key,
    type: goal.type,
    count: goal.count,
    value: goal.value === undefined ? '' : String(goal.value),
    ...settingsDraft(goal),
  };
}

function optionalSelector(selector: string): { selector?: string } {
  const trimmed = selector.trim();
  return trimmed === '' ? {} : { selector: trimmed };
}

function settingsOf(draft: GoalDraft): Record<string, unknown> {
  switch (draft.type) {
    case 'click':
      return { ...optionalSelector(draft.selector), page: draft.page };
    case 'submit':
      return {
        ...optionalSelector(draft.selector),
        successOnly: draft.successOnly,
        page: draft.page,
      };
    case 'pageview':
      return { page: draft.page };
    case 'scroll':
      return { depth: draft.depth, page: draft.page };
    case 'time':
      return { seconds: Number(draft.seconds), activeOnly: draft.activeOnly, page: draft.page };
    case 'code':
      return { event: draft.event.trim() };
  }
}

/** The body the API takes, before it is checked. */
function inputOf(draft: GoalDraft): Record<string, unknown> {
  const value = draft.value.trim();
  return {
    key: draft.key.trim(),
    name: draft.name,
    type: draft.type,
    settings: settingsOf(draft),
    count: draft.count,
    ...(value === '' ? {} : { value: Number(value) }),
  };
}

function usesPages(type: GoalType): boolean {
  return type !== 'code';
}

/** Checks the editor never leaves to the API: a path for a page rule, a name for an event. */
function formErrors(draft: GoalDraft): DraftErrors {
  const needsPath = usesPages(draft.type) && draft.page.match !== 'all';
  return {
    ...(needsPath && draft.page.path.trim() === '' ? { path: MESSAGES.path } : {}),
    ...(draft.type === 'code' && draft.event.trim() === '' ? { event: MESSAGES.event } : {}),
  };
}

/** Which field an API issue belongs to, and what to say about it. */
function fieldError(path: readonly PropertyKey[], message: string): [DraftField, string] | null {
  const [first, second, third] = path;
  if (first === 'name' || first === 'key') {
    return [first, message];
  }
  if (first === 'value') {
    return ['value', MESSAGES.value];
  }
  if (first !== 'settings') {
    return null;
  }
  switch (second) {
    case 'selector':
      return ['selector', MESSAGES.selector];
    case 'seconds':
      return ['seconds', MESSAGES.seconds];
    case 'event':
      return ['event', message];
    case 'page':
      return third === 'path' ? ['path', MESSAGES.pathLength] : null;
    default:
      return null;
  }
}

/** The goal the API will take, or what to fix first, field by field. */
export function validateDraft(draft: GoalDraft): DraftResult {
  const parsed = goalInputSchema.safeParse(inputOf(draft));
  const checks = formErrors(draft);
  const issues = parsed.success
    ? []
    : parsed.error.issues
        .map((issue) => fieldError(issue.path, issue.message))
        .filter((error) => error !== null);
  // The first issue about a field is the one to fix first.
  const fromApi: DraftErrors = Object.fromEntries(
    issues.filter(([field], index) => issues.findIndex(([other]) => other === field) === index),
  );
  const errors: DraftErrors = { ...fromApi, ...checks };
  if (parsed.success && Object.keys(errors).length === 0) {
    return { ok: true, input: parsed.data };
  }
  return { ok: false, errors };
}

/** How many of the site's tests measure the goal, whatever their status. */
export function usageCount(goal: Goal, experiments: readonly Experiment[]): number {
  const names = [goal.key, goal.id];
  return experiments.filter(
    (experiment) =>
      names.includes(experiment.primaryGoal) ||
      experiment.secondaryGoals.some((name) => names.includes(name)),
  ).length;
}

export function usedInLabel(count: number): string {
  return `used in ${count} ${count === 1 ? 'test' : 'tests'}`;
}

/** How to mark an element for a click goal without a selector, on the site's platform. */
export function clickHint(platform: string, key: string): string {
  const shown = key === '' ? 'your-key' : key;
  return platform === 'webflow'
    ? `Or give the element dx-goal="${shown}" in the Webflow Designer.`
    : `Or add data-dx-goal="${shown}" to the element.`;
}

const CONVERT_MODULES: Readonly<Record<string, string>> = {
  astro: '@damascus/astro/client',
  next: '@damascus/next/client',
};

/** The call that fires a programmatic goal, in the site's own code. */
export function convertSnippet(platform: string, event: string, value: number | undefined): string {
  const name = event.trim() === '' ? 'event_name' : event.trim();
  const call = `convert('${name}'${value === undefined ? '' : `, { value: ${value} }`});`;
  if (platform === 'webflow') {
    return `damascus.${call}`;
  }
  const module = CONVERT_MODULES[platform] ?? '@damascus/browser';
  return `import { convert } from '${module}';\n\n${call}`;
}
