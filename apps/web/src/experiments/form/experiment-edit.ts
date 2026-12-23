import type { ExperimentUpdate, Rule } from '@damascus/core';
import { audienceSchema, pageMatchSchema } from '@damascus/core/schema';
import type { Experiment } from '../../api/schemas';
import { fieldSpec } from './audience-rules';
import {
  type ExperimentDraft,
  type ExperimentStep,
  type RuleDraft,
  variantTitle,
} from './experiment-draft';
import {
  type ExperimentErrors,
  experimentBody,
  type NameAndHypothesis,
  validateExperiment,
} from './experiment-validate';

export type EditResult =
  | { readonly ok: true; readonly update: ExperimentUpdate | null }
  | { readonly ok: false; readonly errors: ExperimentErrors; readonly step: ExperimentStep };

/** What in an edit starts a launched test's results over. */
export interface Restart {
  readonly split: boolean;
  readonly goal: boolean;
}

/** The fields an edit can send, as the Worker names them. */
const UPDATE_FIELDS = [
  'name',
  'hypothesis',
  'page',
  'variants',
  'primaryGoal',
  'secondaryGoals',
  'audience',
  'traffic',
] as const;
type UpdateField = (typeof UPDATE_FIELDS)[number];

const LAUNCHED: ReadonlySet<Experiment['status']> = new Set(['running', 'paused']);

/** Running or paused: its code is on the site, and it has results to keep. */
export function isLive(experiment: Experiment): boolean {
  return LAUNCHED.has(experiment.status);
}

function ruleDraftFrom(rule: Rule, id: number): RuleDraft {
  const base = { id, field: rule.field, param: rule.param ?? '', op: rule.op, value: '' };
  if (Array.isArray(rule.value)) {
    return fieldSpec(rule.field).kind === 'choice'
      ? { ...base, choices: rule.value }
      : { ...base, value: rule.value.join(', '), choices: [] };
  }
  return { ...base, value: rule.value === undefined ? '' : String(rule.value), choices: [] };
}

/**
 * A saved test as the sheet holds it. A variant named only its title starts
 * blank, as in a new test. Null when its page rule or audience is one this
 * version of the app doesn't know, so it can't show them.
 */
export function draftFromExperiment(experiment: Experiment): ExperimentDraft | null {
  const page = pageMatchSchema.safeParse(experiment.page);
  const audience = audienceSchema.nullable().safeParse(experiment.audience ?? null);
  if (!page.success || !audience.success) {
    return null;
  }
  return {
    name: experiment.name,
    key: experiment.key,
    hypothesis: experiment.hypothesis ?? '',
    page: page.data,
    variants: experiment.variants.map((variant, index) => ({
      key: variant.key,
      name: variant.name === variantTitle(variant.key, index) ? '' : variant.name,
      weight: String(variant.weight),
    })),
    primaryGoal: experiment.primaryGoal,
    secondaryGoals: experiment.secondaryGoals,
    audienceMatch: audience.data?.match ?? 'all',
    rules: (audience.data?.rules ?? []).map((rule, index) => ruleDraftFrom(rule, index + 1)),
    traffic: String(experiment.traffic),
  };
}

/** JSON with every object's keys in order, so equal values compare equal. */
function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    inner !== null && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)))
      : inner,
  );
}

/** One field of a body, in a form that compares by value. Other goals compare in any order. */
function comparable(field: UpdateField, body: Readonly<Record<string, unknown>>): string {
  const value = body[field] ?? null;
  return stableJson(field === 'secondaryGoals' && Array.isArray(value) ? value.toSorted() : value);
}

/**
 * The edit to send: only the fields that differ from where the sheet
 * started, compared as the Worker would get them, so a rule removed and
 * added back is no change. Null when nothing differs.
 */
export function validateEdit(start: ExperimentDraft, draft: ExperimentDraft): EditResult {
  const result = validateExperiment(draft);
  if (!result.ok) {
    return result;
  }
  const [before, after] = [experimentBody(start), experimentBody(draft)];
  const changed = new Set(
    UPDATE_FIELDS.filter((field) => comparable(field, before) !== comparable(field, after)),
  );
  if (changed.size === 0) {
    return { ok: true, update: null };
  }
  const { input } = result;
  return {
    ok: true,
    update: {
      ...(changed.has('name') ? { name: input.name } : {}),
      // An empty hypothesis clears it; leaving it out would keep the old one.
      ...(changed.has('hypothesis') ? { hypothesis: input.hypothesis ?? '' } : {}),
      ...(changed.has('page') ? { page: input.page } : {}),
      ...(changed.has('variants') ? { variants: input.variants } : {}),
      ...(changed.has('primaryGoal') ? { primaryGoal: input.primaryGoal } : {}),
      ...(changed.has('secondaryGoals') ? { secondaryGoals: input.secondaryGoals } : {}),
      ...(changed.has('audience') ? { audience: input.audience } : {}),
      ...(changed.has('traffic') ? { traffic: input.traffic } : {}),
    },
  };
}

/**
 * The edit to send a finished test, which takes only a new name or
 * hypothesis. Null when neither changed.
 */
export function detailsUpdate(
  experiment: Experiment,
  { name, hypothesis }: NameAndHypothesis,
): ExperimentUpdate | null {
  const [newName, newHypothesis] = [name.trim(), hypothesis.trim()];
  const update: ExperimentUpdate = {
    ...(newName === experiment.name ? {} : { name: newName }),
    ...(newHypothesis === (experiment.hypothesis ?? '') ? {} : { hypothesis: newHypothesis }),
  };
  return Object.keys(update).length === 0 ? null : update;
}

/** Each variant's key and share, as the Worker compares splits. Names don't count. */
function splitOf(draft: ExperimentDraft): string {
  return draft.variants.map((variant) => `${variant.key}=${Number(variant.weight.trim())}`).join();
}

/**
 * Whether saving starts a launched test's results over, as the Worker
 * decides it: a new split, which adding or removing a variant makes too, or
 * a new primary goal. A draft has no results to start over.
 */
export function restartOf(
  experiment: Experiment,
  start: ExperimentDraft,
  draft: ExperimentDraft,
): Restart {
  if (!isLive(experiment)) {
    return { split: false, goal: false };
  }
  return {
    split: splitOf(start) !== splitOf(draft),
    goal: start.primaryGoal !== draft.primaryGoal,
  };
}

/** What the sheet says beside Save Changes when saving starts the results over. */
export function restartNote({ split, goal }: Restart): string | null {
  if (split && goal) {
    return 'The new split and goal start the results over from now.';
  }
  if (split) {
    return 'The new split starts the results over from now.';
  }
  return goal ? 'The new goal starts the results over from now.' : null;
}
