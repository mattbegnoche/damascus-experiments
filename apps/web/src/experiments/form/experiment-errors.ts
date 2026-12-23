import type { PageMatch } from '@damascus/core';
import type { ExperimentDraft, RuleDraft, VariantDraft } from './experiment-draft';
import type { ExperimentErrors } from './experiment-validate';

/** Field ids that name one variant or rule, such as `variant:b` or `rule-param:3`. */
const PART_FIELD = /^(variant|weight|rule-param|rule):(.+)$/;

function samePage(before: PageMatch, after: PageMatch): boolean {
  return (
    before.match === after.match &&
    before.path === after.path &&
    before.ignoreQuery === after.ignoreQuery
  );
}

/** The split as one string, so a new weight, variant or removal shows as a difference. */
function splitOf(draft: ExperimentDraft): string {
  return draft.variants.map((variant) => `${variant.key}=${variant.weight}`).join(',');
}

function variantIn(draft: ExperimentDraft, key: string): VariantDraft | undefined {
  return draft.variants.find((variant) => variant.key === key);
}

function ruleIn(draft: ExperimentDraft, id: string): RuleDraft | undefined {
  return draft.rules.find((rule) => String(rule.id) === id);
}

/** Whether a change touched what an error on one variant or rule is about. */
function isPartAnswered(
  kind: string,
  id: string,
  before: ExperimentDraft,
  after: ExperimentDraft,
): boolean {
  if (kind === 'variant' || kind === 'weight') {
    const [was, now] = [variantIn(before, id), variantIn(after, id)];
    if (!was || !now) {
      return true;
    }
    return kind === 'variant' ? was.name !== now.name : was.weight !== now.weight;
  }
  const [was, now] = [ruleIn(before, id), ruleIn(after, id)];
  if (!was || !now || was.field !== now.field) {
    return true;
  }
  return kind === 'rule-param'
    ? was.param !== now.param
    : was.op !== now.op || was.value !== now.value || was.choices !== now.choices;
}

/** Whether the change from `before` to `after` touched what a field's error is about. */
function isAnswered(field: string, before: ExperimentDraft, after: ExperimentDraft): boolean {
  const part = PART_FIELD.exec(field);
  if (part?.[1] !== undefined && part[2] !== undefined) {
    return isPartAnswered(part[1], part[2], before, after);
  }
  switch (field) {
    case 'name':
    case 'key':
    case 'hypothesis':
    case 'primaryGoal':
    case 'traffic':
      return before[field] !== after[field];
    case 'path':
      return !samePage(before.page, after.page);
    case 'weights':
      return splitOf(before) !== splitOf(after);
    default:
      // A refusal the form couldn't place on a field; any change may answer it.
      return true;
  }
}

/**
 * The errors still worth showing after a change: each goes once someone
 * edits what it's about, and comes back at the next check if still wrong.
 */
export function errorsAfterChange(
  errors: ExperimentErrors,
  before: ExperimentDraft,
  after: ExperimentDraft,
): ExperimentErrors {
  return Object.fromEntries(
    Object.entries(errors).filter(([field]) => !isAnswered(field, before, after)),
  );
}
