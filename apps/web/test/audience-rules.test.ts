import { RULE_FIELDS } from '@damascus/core/schema';
import { describe, expect, it } from 'vitest';
import {
  changeRuleField,
  changeRuleOp,
  fieldSpec,
  newRule,
  OP_LABELS,
  opsFor,
  RULE_FIELD_SPECS,
  ruleBody,
  splitList,
} from '../src/experiments/form/audience-rules';
import type { RuleDraft } from '../src/experiments/form/experiment-draft';

function rule(fields: Partial<RuleDraft>): RuleDraft {
  return { ...newRule(1), ...fields };
}

describe('the rule fields', () => {
  it('offers every field the Worker matches on, once', () => {
    const fields = RULE_FIELD_SPECS.map((spec) => spec.field);
    expect([...fields].sort()).toEqual([...RULE_FIELDS].sort());
  });

  it('names the fields as the canvas does', () => {
    expect(fieldSpec('device').label).toBe('Screen Size');
    expect(fieldSpec('gclid').label).toBe('Google Ads Click ID (gclid)');
    expect(fieldSpec('weekday').choices.map((choice) => choice.label)).toEqual([
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ]);
  });

  it('offers the operators that suit each kind of field', () => {
    expect(opsFor('utm_campaign')).toEqual([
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
    ]);
    expect(opsFor('device')).toEqual(['is', 'is_not', 'any_of', 'none_of']);
    expect(opsFor('hour')).toEqual(['is', 'is_not', 'gt', 'lt']);
    expect(OP_LABELS.any_of).toBe('is any of');
    expect(OP_LABELS.not_exists).toBe('is not set');
  });
});

describe('newRule, changeRuleField and changeRuleOp', () => {
  it('starts with the URL', () => {
    expect(newRule(7)).toEqual({
      id: 7,
      field: 'url',
      param: '',
      op: 'is',
      value: '',
      choices: [],
    });
  });

  it('keeps the operator when the new field allows it, and clears what no longer fits', () => {
    const typed = rule({ op: 'contains', value: 'pricing' });
    expect(changeRuleField(typed, 'referrer')).toEqual({ ...typed, field: 'referrer' });
    expect(changeRuleField(typed, 'device')).toEqual({
      ...typed,
      field: 'device',
      op: 'is',
      value: '',
    });
  });

  it('carries a single choice into a list and back', () => {
    const one = rule({ field: 'device', op: 'is', value: 'tablet' });
    const listed = changeRuleOp(one, 'any_of');
    expect(listed).toMatchObject({ op: 'any_of', choices: ['tablet'] });
    expect(changeRuleOp({ ...listed, choices: ['mobile', 'tablet'] }, 'is')).toMatchObject({
      op: 'is',
      value: 'mobile',
    });
  });
});

describe('splitList', () => {
  it('splits on commas, trims and drops repeats and blanks', () => {
    expect(splitList(' spring , Summer,, spring ,summer ')).toEqual(['spring', 'Summer']);
    expect(splitList(' , ')).toEqual([]);
  });
});

describe('ruleBody', () => {
  it('sends text, lists, numbers and presence the way the Worker reads them', () => {
    expect(ruleBody(rule({ field: 'path', op: 'starts_with', value: ' /blog ' }))).toEqual({
      field: 'path',
      op: 'starts_with',
      value: '/blog',
    });
    expect(ruleBody(rule({ field: 'utm_source', op: 'any_of', value: 'news, ads' }))).toEqual({
      field: 'utm_source',
      op: 'any_of',
      value: ['news', 'ads'],
    });
    expect(ruleBody(rule({ field: 'device', op: 'none_of', choices: ['mobile'] }))).toEqual({
      field: 'device',
      op: 'none_of',
      value: ['mobile'],
    });
    expect(ruleBody(rule({ field: 'hour', op: 'gt', value: '17' }))).toEqual({
      field: 'hour',
      op: 'gt',
      value: 17,
    });
    expect(ruleBody(rule({ field: 'hour', op: 'is', value: '9' }))).toEqual({
      field: 'hour',
      op: 'is',
      value: '9',
    });
    expect(ruleBody(rule({ field: 'gclid', op: 'exists', value: 'left over' }))).toEqual({
      field: 'gclid',
      op: 'exists',
    });
    expect(ruleBody(rule({ field: 'query', param: ' plan ', op: 'is', value: 'annual' }))).toEqual({
      field: 'query',
      param: 'plan',
      op: 'is',
      value: 'annual',
    });
  });
});
