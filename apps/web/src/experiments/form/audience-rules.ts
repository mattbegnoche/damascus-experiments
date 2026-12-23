import type { RuleField, RuleOp } from '@damascus/core';
import type { RuleDraft } from './experiment-draft';

/** How a field's values are written: free text, one of a set, or a number. */
export type RuleKind = 'text' | 'choice' | 'number';

export const RULE_GROUPS = ['Page', 'Devices & Visitors', 'Location & Time', 'Sources'] as const;
export type RuleGroup = (typeof RULE_GROUPS)[number];

export interface RuleChoice {
  readonly value: string;
  readonly label: string;
}

/** A field a rule can check, as the Audience screen offers it. */
export interface RuleFieldSpec {
  readonly field: RuleField;
  readonly label: string;
  readonly group: RuleGroup;
  readonly kind: RuleKind;
  /** The values to pick from, for a field with set ones. */
  readonly choices: readonly RuleChoice[];
  /** An example value, for a field typed in. */
  readonly placeholder: string;
}

const OPS_BY_KIND: Readonly<Record<RuleKind, readonly RuleOp[]>> = {
  text: [
    'is',
    'is_not',
    'contains',
    'not_contains',
    'starts_with',
    'ends_with',
    'any_of',
    'none_of',
    'exists',
    'not_exists',
  ],
  choice: ['is', 'is_not', 'any_of', 'none_of'],
  number: ['is', 'is_not', 'gt', 'lt'],
};

export const OP_LABELS: Readonly<Record<RuleOp, string>> = {
  is: 'is',
  is_not: 'is not',
  contains: 'contains',
  not_contains: 'doesn’t contain',
  starts_with: 'starts with',
  ends_with: 'ends with',
  any_of: 'is any of',
  none_of: 'is none of',
  exists: 'is set',
  not_exists: 'is not set',
  gt: 'is more than',
  lt: 'is less than',
};

const LIST_OPS: ReadonlySet<RuleOp> = new Set(['any_of', 'none_of']);
const NUMBER_OPS: ReadonlySet<RuleOp> = new Set(['gt', 'lt']);
const PRESENCE_OPS: ReadonlySet<RuleOp> = new Set(['exists', 'not_exists']);

export function isListOp(op: RuleOp): boolean {
  return LIST_OPS.has(op);
}

export function isNumberOp(op: RuleOp): boolean {
  return NUMBER_OPS.has(op);
}

export function isPresenceOp(op: RuleOp): boolean {
  return PRESENCE_OPS.has(op);
}

function choices(...pairs: readonly (readonly [string, string])[]): readonly RuleChoice[] {
  return pairs.map(([value, label]) => ({ value, label }));
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function text(
  field: RuleField,
  label: string,
  group: RuleGroup,
  placeholder: string,
): RuleFieldSpec {
  return { field, label, group, kind: 'text', choices: [], placeholder };
}

function choice(
  field: RuleField,
  label: string,
  group: RuleGroup,
  options: readonly RuleChoice[],
): RuleFieldSpec {
  return { field, label, group, kind: 'choice', choices: options, placeholder: '' };
}

/**
 * Every field the Worker matches on, in the canvas's menu order. Values come
 * from the visitor's request, as the SDKs read them: browsers and systems by
 * the names below, countries and regions by their codes, the hour in the
 * visitor's time zone.
 */
export const RULE_FIELD_SPECS: readonly RuleFieldSpec[] = [
  text('url', 'URL', 'Page', 'https://example.com/pricing'),
  text('path', 'Path', 'Page', '/pricing'),
  text('query', 'Query Parameter', 'Page', 'annual'),
  choice(
    'browser',
    'Browser',
    'Devices & Visitors',
    choices(
      ['chrome', 'Chrome'],
      ['safari', 'Safari'],
      ['firefox', 'Firefox'],
      ['edge', 'Edge'],
      ['opera', 'Opera'],
      ['samsung', 'Samsung Internet'],
      ['other', 'Other'],
    ),
  ),
  text('language', 'Browser Language', 'Devices & Visitors', 'en'),
  choice(
    'os',
    'Operating System',
    'Devices & Visitors',
    choices(
      ['macos', 'macOS'],
      ['windows', 'Windows'],
      ['ios', 'iOS'],
      ['android', 'Android'],
      ['chromeos', 'ChromeOS'],
      ['linux', 'Linux'],
      ['other', 'Other'],
    ),
  ),
  choice(
    'device',
    'Screen Size',
    'Devices & Visitors',
    choices(['desktop', 'Desktop'], ['tablet', 'Tablet'], ['mobile', 'Phone']),
  ),
  choice(
    'visitor_type',
    'Visitor Type',
    'Devices & Visitors',
    choices(['new', 'New visitors'], ['returning', 'Returning visitors']),
  ),
  text('country', 'Country', 'Location & Time', 'US'),
  text('region', 'Region', 'Location & Time', 'CA'),
  {
    field: 'hour',
    label: 'Time of Day',
    group: 'Location & Time',
    kind: 'number',
    choices: [],
    placeholder: '17',
  },
  choice(
    'weekday',
    'Day of Week',
    'Location & Time',
    WEEKDAYS.map((label, index) => ({ value: String(index), label })),
  ),
  choice(
    'traffic_source',
    'Traffic Source',
    'Sources',
    choices(
      ['direct', 'Direct'],
      ['search', 'Search'],
      ['social', 'Social'],
      ['email', 'Email'],
      ['paid', 'Paid'],
      ['referral', 'Referral'],
    ),
  ),
  text('referrer', 'Referrer', 'Sources', 'https://news.ycombinator.com/'),
  text('utm_source', 'UTM Source', 'Sources', 'newsletter'),
  text('utm_medium', 'UTM Medium', 'Sources', 'email'),
  text('utm_campaign', 'UTM Campaign', 'Sources', 'spring-launch'),
  text('utm_content', 'UTM Content', 'Sources', 'hero-link'),
  text('utm_term', 'UTM Term', 'Sources', 'ab testing'),
  text('gclid', 'Google Ads Click ID (gclid)', 'Sources', ''),
];

const SPECS = new Map(RULE_FIELD_SPECS.map((spec) => [spec.field, spec]));

export function fieldSpec(field: RuleField): RuleFieldSpec {
  const spec = SPECS.get(field);
  if (!spec) {
    throw new Error(`No rule field "${field}"`);
  }
  return spec;
}

export function opsFor(field: RuleField): readonly RuleOp[] {
  return OPS_BY_KIND[fieldSpec(field).kind];
}

/** A new rule on the URL, the first field the menu offers. */
export function newRule(id: number): RuleDraft {
  return { id, field: 'url', param: '', op: 'is', value: '', choices: [] };
}

/** Switches a rule's field, keeping its operator and values when they still fit. */
export function changeRuleField(rule: RuleDraft, field: RuleField): RuleDraft {
  const isSameKind = fieldSpec(field).kind === fieldSpec(rule.field).kind;
  const ops = opsFor(field);
  const op = ops.includes(rule.op) ? rule.op : (ops[0] ?? 'is');
  return isSameKind ? { ...rule, field, op } : { ...rule, field, op, value: '', choices: [] };
}

/** Switches a rule's operator, carrying a picked value into a list of picks and back. */
export function changeRuleOp(rule: RuleDraft, op: RuleOp): RuleDraft {
  if (fieldSpec(rule.field).kind !== 'choice' || isListOp(op) === isListOp(rule.op)) {
    return { ...rule, op };
  }
  return isListOp(op)
    ? { ...rule, op, choices: rule.value === '' ? [] : [rule.value] }
    : { ...rule, op, value: rule.choices[0] ?? '' };
}

/** Values typed with commas between them, trimmed, without blanks or repeats in any case. */
export function splitList(typed: string): string[] {
  const values = typed
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value !== '');
  return values.filter(
    (value, index) =>
      values.findIndex((other) => other.toLowerCase() === value.toLowerCase()) === index,
  );
}

function ruleValue(rule: RuleDraft): string | number | readonly string[] | undefined {
  const kind = fieldSpec(rule.field).kind;
  if (isPresenceOp(rule.op)) {
    return undefined;
  }
  if (isListOp(rule.op)) {
    return kind === 'choice' ? rule.choices : splitList(rule.value);
  }
  return isNumberOp(rule.op) ? Number(rule.value.trim()) : rule.value.trim();
}

/** A rule as the Worker takes it, before it is checked. */
export function ruleBody(rule: RuleDraft): Record<string, unknown> {
  const value = ruleValue(rule);
  return {
    field: rule.field,
    ...(rule.field === 'query' ? { param: rule.param.trim() } : {}),
    op: rule.op,
    ...(value === undefined ? {} : { value }),
  };
}
