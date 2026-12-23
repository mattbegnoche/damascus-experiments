import { type ExperimentInput, KEY_PATTERN } from '@damascus/core';
import { experimentInputSchema } from '@damascus/core/schema';
import { asSentence } from '../../format';
import {
  fieldSpec,
  isListOp,
  isNumberOp,
  isPresenceOp,
  type RuleKind,
  ruleBody,
  splitList,
} from './audience-rules';
import {
  EXPERIMENT_STEPS,
  type ExperimentDraft,
  type ExperimentStep,
  type RuleDraft,
  variantTitle,
} from './experiment-draft';

/** What to fix, by field: `name`, `variant:b`, `rule:3` and so on. */
export type ExperimentErrors = Readonly<Record<string, string>>;

export type ExperimentResult =
  | { readonly ok: true; readonly input: ExperimentInput }
  | { readonly ok: false; readonly errors: ExperimentErrors; readonly step: ExperimentStep };

const TOTAL_PERCENT = 100;
const LIMITS = {
  name: 120,
  hypothesis: 2_000,
  path: 512,
  param: 64,
  value: 512,
  values: 300,
  hour: 23,
} as const;

const MESSAGES = {
  name: 'Give the test a name.',
  key: 'Give the test a key.',
  keyPattern: 'Use lowercase letters, digits and dashes, starting with a letter or digit.',
  path: 'Enter a path, such as /pricing.',
  goal: 'Choose the goal that decides the winner.',
  percent: 'Use a whole number from 0 to 100.',
  param: 'Name the query parameter.',
  value: 'Enter a value.',
  choice: 'Choose one.',
  choices: 'Choose at least one.',
  values: 'Enter at least one value.',
  tooManyValues: `Use at most ${LIMITS.values} values.`,
  number: 'Enter a number.',
  hour: `Use a whole hour from 0 to ${LIMITS.hour}.`,
} as const;

function tooLong(limit: number): string {
  return `Use at most ${limit.toLocaleString('en-US')} characters.`;
}

export function variantNameField(key: string): string {
  return `variant:${key}`;
}

export function weightField(key: string): string {
  return `weight:${key}`;
}

export function ruleValueField(id: number): string {
  return `rule:${id}`;
}

export function ruleParamField(id: number): string {
  return `rule-param:${id}`;
}

const DETAILS_FIELDS: ReadonlySet<string> = new Set(['name', 'key', 'path', 'hypothesis']);

/** The step that shows a field. Anything else, such as a refusal, shows on the last. */
export function stepOf(field: string): ExperimentStep {
  if (DETAILS_FIELDS.has(field)) {
    return 'details';
  }
  if (field.startsWith('variant:')) {
    return 'variants';
  }
  return field === 'primaryGoal' ? 'goal' : 'audience';
}

type ErrorEntry = readonly [string, string];

/** The fields a finished test still takes. */
export type NameAndHypothesis = Pick<ExperimentDraft, 'name' | 'hypothesis'>;

function checkText({ name, hypothesis }: NameAndHypothesis): ErrorEntry[] {
  const trimmed = name.trim();
  const entries: (ErrorEntry | null)[] = [
    trimmed === '' ? ['name', MESSAGES.name] : null,
    trimmed.length > LIMITS.name ? ['name', tooLong(LIMITS.name)] : null,
    hypothesis.trim().length > LIMITS.hypothesis
      ? ['hypothesis', tooLong(LIMITS.hypothesis)]
      : null,
  ];
  return entries.filter((entry) => entry !== null);
}

function checkDetails(draft: ExperimentDraft): ErrorEntry[] {
  const key = draft.key.trim();
  const path = draft.page.path.trim();
  const usesPath = draft.page.match !== 'all';
  const entries: (ErrorEntry | null)[] = [
    key === '' ? ['key', MESSAGES.key] : null,
    key !== '' && !KEY_PATTERN.test(key) ? ['key', MESSAGES.keyPattern] : null,
    usesPath && path === '' ? ['path', MESSAGES.path] : null,
    usesPath && path.length > LIMITS.path ? ['path', tooLong(LIMITS.path)] : null,
  ];
  return [...checkText(draft), ...entries.filter((entry) => entry !== null)];
}

/** What to fix in a name and hypothesis before saving them. */
export function checkNameAndHypothesis(fields: NameAndHypothesis): ExperimentErrors {
  return firstPerField(checkText(fields));
}

function checkVariants(draft: ExperimentDraft): ErrorEntry[] {
  return draft.variants
    .filter((variant) => variant.name.trim().length > LIMITS.name)
    .map((variant) => [variantNameField(variant.key), tooLong(LIMITS.name)]);
}

/** A whole percentage as typed, or null for anything else. */
function wholePercent(typed: string): number | null {
  const trimmed = typed.trim();
  const value = Number(trimmed);
  return /^\d+$/.test(trimmed) && value <= TOTAL_PERCENT ? value : null;
}

function checkSplit(draft: ExperimentDraft): ErrorEntry[] {
  const weights = draft.variants.map((variant) => ({
    key: variant.key,
    weight: wholePercent(variant.weight),
  }));
  const unreadable = weights
    .filter(({ weight }) => weight === null)
    .map(({ key }): ErrorEntry => [weightField(key), MESSAGES.percent]);
  if (unreadable.length > 0) {
    return unreadable;
  }
  const total = weights.reduce((sum, { weight }) => sum + (weight ?? 0), 0);
  return total === TOTAL_PERCENT
    ? []
    : [['weights', `The split adds up to ${total}%. Make it add up to ${TOTAL_PERCENT}%.`]];
}

function listError(rule: RuleDraft, kind: RuleKind): string | null {
  const values = kind === 'choice' ? rule.choices : splitList(rule.value);
  if (values.length === 0) {
    return kind === 'choice' ? MESSAGES.choices : MESSAGES.values;
  }
  if (values.length > LIMITS.values) {
    return MESSAGES.tooManyValues;
  }
  return values.some((value) => value.length > LIMITS.value) ? tooLong(LIMITS.value) : null;
}

function numberError(typed: string): string | null {
  const value = Number(typed);
  if (typed === '' || !Number.isFinite(value)) {
    return MESSAGES.number;
  }
  return Number.isInteger(value) && value >= 0 && value <= LIMITS.hour ? null : MESSAGES.hour;
}

/** What a rule's value lacks for its operator, if anything. */
function ruleValueError(rule: RuleDraft): string | null {
  const { kind } = fieldSpec(rule.field);
  if (isPresenceOp(rule.op)) {
    return null;
  }
  if (isListOp(rule.op)) {
    return listError(rule, kind);
  }
  const typed = rule.value.trim();
  if (kind === 'number' || isNumberOp(rule.op)) {
    return numberError(typed);
  }
  if (typed === '') {
    return kind === 'choice' ? MESSAGES.choice : MESSAGES.value;
  }
  return typed.length > LIMITS.value ? tooLong(LIMITS.value) : null;
}

function checkRule(rule: RuleDraft): ErrorEntry[] {
  const param = rule.param.trim();
  const valueError = ruleValueError(rule);
  const entries: (ErrorEntry | null)[] = [
    rule.field === 'query' && param === '' ? [ruleParamField(rule.id), MESSAGES.param] : null,
    rule.field === 'query' && param.length > LIMITS.param
      ? [ruleParamField(rule.id), tooLong(LIMITS.param)]
      : null,
    valueError === null ? null : [ruleValueField(rule.id), valueError],
  ];
  return entries.filter((entry) => entry !== null);
}

function checkAudience(draft: ExperimentDraft): ErrorEntry[] {
  return [
    ...checkSplit(draft),
    ...(wholePercent(draft.traffic) === null ? [['traffic', MESSAGES.percent] as const] : []),
    ...draft.rules.flatMap(checkRule),
  ];
}

const STEP_CHECKS: Readonly<Record<ExperimentStep, (draft: ExperimentDraft) => ErrorEntry[]>> = {
  details: checkDetails,
  variants: checkVariants,
  goal: (draft) => (draft.primaryGoal === '' ? [['primaryGoal', MESSAGES.goal]] : []),
  audience: checkAudience,
};

/** The first thing to fix about each field one step shows. */
function firstPerField(entries: readonly ErrorEntry[]): ExperimentErrors {
  return Object.fromEntries(
    entries.filter(([field], index) => entries.findIndex(([other]) => other === field) === index),
  );
}

/** What to fix before leaving a step. */
export function checkStep(draft: ExperimentDraft, step: ExperimentStep): ExperimentErrors {
  return firstPerField(STEP_CHECKS[step](draft));
}

/** The body the Worker takes, before it is checked. Blank variant names become their titles. */
export function experimentBody(draft: ExperimentDraft): Record<string, unknown> {
  const hypothesis = draft.hypothesis.trim();
  return {
    key: draft.key.trim(),
    name: draft.name,
    ...(hypothesis === '' ? {} : { hypothesis }),
    page: draft.page.match === 'all' ? { ...draft.page, path: '/' } : draft.page,
    variants: draft.variants.map((variant, index) => ({
      key: variant.key,
      name: variant.name.trim() === '' ? variantTitle(variant.key, index) : variant.name,
      weight: Number(variant.weight.trim()),
    })),
    primaryGoal: draft.primaryGoal,
    secondaryGoals: draft.secondaryGoals.filter((key) => key !== draft.primaryGoal),
    audience:
      draft.rules.length === 0
        ? null
        : { match: draft.audienceMatch, rules: draft.rules.map(ruleBody) },
    traffic: Number(draft.traffic.trim()),
  };
}

/** Fields the form shows under the schema's own names. */
const SCHEMA_FIELDS: ReadonlySet<string> = new Set([...DETAILS_FIELDS, 'primaryGoal', 'traffic']);

/** Which field an issue the schema found belongs to. */
function schemaField(path: readonly PropertyKey[], draft: ExperimentDraft): string {
  const [first, second, third, fourth] = path;
  if (first === 'page') {
    return 'path';
  }
  if (first === 'variants') {
    const variant = typeof second === 'number' ? draft.variants[second] : undefined;
    if (!variant) {
      return 'weights';
    }
    return third === 'weight' ? weightField(variant.key) : variantNameField(variant.key);
  }
  if (first === 'audience') {
    const rule = typeof third === 'number' ? draft.rules[third] : undefined;
    if (!rule) {
      return 'form';
    }
    return fourth === 'param' ? ruleParamField(rule.id) : ruleValueField(rule.id);
  }
  return typeof first === 'string' && SCHEMA_FIELDS.has(first) ? first : 'form';
}

/** The test the Worker will take, or what to fix and the first step that shows it. */
export function validateExperiment(draft: ExperimentDraft): ExperimentResult {
  const checks = EXPERIMENT_STEPS.flatMap((step) => STEP_CHECKS[step](draft));
  const parsed = experimentInputSchema.safeParse(experimentBody(draft));
  const fromSchema: ErrorEntry[] = parsed.success
    ? []
    : parsed.error.issues.map((issue) => [
        schemaField(issue.path, draft),
        asSentence(issue.message),
      ]);
  // The form's own words come first, so they win over the schema's for the same field.
  const errors = firstPerField([...checks, ...fromSchema]);
  if (parsed.success && Object.keys(errors).length === 0) {
    return { ok: true, input: parsed.data };
  }
  const fields = Object.keys(errors);
  const step =
    EXPERIMENT_STEPS.find((candidate) => fields.some((field) => stepOf(field) === candidate)) ??
    'audience';
  return { ok: false, errors, step };
}
