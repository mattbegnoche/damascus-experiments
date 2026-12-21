import type { Audience, Rule } from './schema/audience';

/** What is known about a visitor when a variant is picked. Every field is optional. */
export interface RuleContext {
  readonly url?: string;
  readonly path?: string;
  readonly query?: Readonly<Record<string, string>>;
  readonly referrer?: string;
  readonly traffic_source?: string;
  readonly utm_source?: string;
  readonly utm_medium?: string;
  readonly utm_campaign?: string;
  readonly utm_content?: string;
  readonly utm_term?: string;
  readonly gclid?: string;
  readonly device?: 'desktop' | 'tablet' | 'mobile';
  readonly browser?: string;
  readonly os?: string;
  readonly language?: string;
  readonly country?: string;
  readonly region?: string;
  readonly hour?: number;
  readonly weekday?: number;
  readonly visitor_type?: 'new' | 'returning';
  readonly visits?: number;
}

type FieldValue = string | number | undefined;

/**
 * Whether a visitor belongs to an audience. No audience, or no rules, lets
 * everyone in. A rule on a field the context does not have never matches,
 * except `not_exists`, so visitors who can't be classified stay out of a test.
 */
export function matches(audience: Audience | null | undefined, ctx: RuleContext): boolean {
  if (!audience || audience.rules.length === 0) {
    return true;
  }
  return audience.match === 'all'
    ? audience.rules.every((rule) => evaluate(rule, ctx))
    : audience.rules.some((rule) => evaluate(rule, ctx));
}

function fieldValue(rule: Rule, ctx: RuleContext): FieldValue {
  if (rule.field === 'query') {
    return rule.param ? ctx.query?.[rule.param] : undefined;
  }
  return ctx[rule.field];
}

function isPresent(value: FieldValue): value is string | number {
  return value !== undefined && value !== '';
}

function normalize(value: string | number): string {
  return String(value).toLowerCase();
}

function toNumber(value: string | number): number | null {
  if (typeof value === 'number') {
    return value;
  }
  const parsed = Number(value);
  return value.trim() !== '' && Number.isFinite(parsed) ? parsed : null;
}

function evaluate(rule: Rule, ctx: RuleContext): boolean {
  const actual = fieldValue(rule, ctx);
  if (rule.op === 'exists') {
    return isPresent(actual);
  }
  if (rule.op === 'not_exists') {
    return !isPresent(actual);
  }
  if (!isPresent(actual)) {
    return false;
  }
  switch (rule.op) {
    case 'any_of':
    case 'none_of':
      return evaluateList(rule.op, actual, rule.value);
    case 'gt':
    case 'lt':
      return evaluateNumber(rule.op, actual, rule.value);
    default:
      return evaluateText(rule.op, actual, rule.value);
  }
}

function evaluateList(op: 'any_of' | 'none_of', actual: string | number, expected: Rule['value']) {
  if (!Array.isArray(expected)) {
    return false;
  }
  const found = expected.some((candidate) => normalize(candidate) === normalize(actual));
  return op === 'any_of' ? found : !found;
}

function evaluateNumber(op: 'gt' | 'lt', actual: string | number, expected: Rule['value']) {
  const left = toNumber(actual);
  if (left === null || typeof expected !== 'number') {
    return false;
  }
  return op === 'gt' ? left > expected : left < expected;
}

function evaluateText(op: Rule['op'], actual: string | number, expected: Rule['value']): boolean {
  if (typeof expected !== 'string' && typeof expected !== 'number') {
    return false;
  }
  const left = normalize(actual);
  const right = normalize(expected);
  switch (op) {
    case 'is':
      return left === right;
    case 'is_not':
      return left !== right;
    case 'contains':
      return left.includes(right);
    case 'not_contains':
      return !left.includes(right);
    case 'starts_with':
      return left.startsWith(right);
    case 'ends_with':
      return left.endsWith(right);
    default:
      return false;
  }
}
