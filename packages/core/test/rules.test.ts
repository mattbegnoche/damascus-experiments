import { describe, expect, it } from 'vitest';
import type { RuleContext } from '../src/rules';
import { matches } from '../src/rules';
import type { Audience, Rule } from '../src/schema/audience';

const one = (rule: Rule, match: Audience['match'] = 'all'): Audience => ({ match, rules: [rule] });

const ctx: RuleContext = {
  url: 'https://acme.com/pricing?plan=pro',
  path: '/pricing',
  query: { plan: 'pro', utm_campaign: 'Spring-Launch' },
  referrer: 'https://www.google.com/',
  utm_campaign: 'Spring-Launch',
  device: 'desktop',
  browser: 'safari',
  country: 'DE',
  hour: 14,
  weekday: 2,
  visitor_type: 'new',
};

describe('matches', () => {
  it('lets everyone in when there is no audience or no rules', () => {
    expect(matches(undefined, ctx)).toBe(true);
    expect(matches({ match: 'all', rules: [] }, ctx)).toBe(true);
  });

  it('compares strings without regard to case', () => {
    expect(matches(one({ field: 'country', op: 'is', value: 'de' }), ctx)).toBe(true);
    expect(matches(one({ field: 'utm_campaign', op: 'contains', value: 'spring' }), ctx)).toBe(
      true,
    );
  });

  it.each<[Rule, boolean]>([
    [{ field: 'device', op: 'is', value: 'desktop' }, true],
    [{ field: 'device', op: 'is_not', value: 'desktop' }, false],
    [{ field: 'referrer', op: 'contains', value: 'google' }, true],
    [{ field: 'referrer', op: 'not_contains', value: 'google' }, false],
    [{ field: 'path', op: 'starts_with', value: '/pri' }, true],
    [{ field: 'path', op: 'ends_with', value: 'cing' }, true],
    [{ field: 'country', op: 'any_of', value: ['US', 'DE'] }, true],
    [{ field: 'country', op: 'none_of', value: ['US', 'DE'] }, false],
    [{ field: 'hour', op: 'gt', value: 12 }, true],
    [{ field: 'hour', op: 'lt', value: 12 }, false],
    [{ field: 'utm_campaign', op: 'exists' }, true],
    [{ field: 'gclid', op: 'exists' }, false],
    [{ field: 'gclid', op: 'not_exists' }, true],
    [{ field: 'query', param: 'plan', op: 'is', value: 'pro' }, true],
    [{ field: 'query', param: 'missing', op: 'exists' }, false],
  ])('evaluates %j as %s', (rule, expected) => {
    expect(matches(one(rule), ctx)).toBe(expected);
  });

  it('treats a missing field as not matching, except for not_exists', () => {
    expect(matches(one({ field: 'region', op: 'is_not', value: 'BY' }), ctx)).toBe(false);
    expect(matches(one({ field: 'region', op: 'none_of', value: ['BY'] }), ctx)).toBe(false);
    expect(matches(one({ field: 'region', op: 'not_exists' }), ctx)).toBe(true);
  });

  it('treats an empty string as missing', () => {
    expect(matches(one({ field: 'referrer', op: 'exists' }), { referrer: '' })).toBe(false);
  });

  it('requires every rule when match is "all"', () => {
    const audience: Audience = {
      match: 'all',
      rules: [
        { field: 'device', op: 'is', value: 'desktop' },
        { field: 'country', op: 'is', value: 'US' },
      ],
    };
    expect(matches(audience, ctx)).toBe(false);
  });

  it('requires one rule when match is "any"', () => {
    const audience: Audience = {
      match: 'any',
      rules: [
        { field: 'device', op: 'is', value: 'mobile' },
        { field: 'country', op: 'is', value: 'DE' },
      ],
    };
    expect(matches(audience, ctx)).toBe(true);
  });

  it('compares numbers numerically, including numeric strings', () => {
    expect(matches(one({ field: 'weekday', op: 'lt', value: 6 }), { weekday: 2 })).toBe(true);
    expect(matches(one({ field: 'hour', op: 'gt', value: 2 }), { hour: 10 })).toBe(true);
    expect(matches(one({ field: 'browser', op: 'gt', value: 2 }), ctx)).toBe(false);
  });

  it('does not match a list operator given a single value, or vice versa', () => {
    expect(matches(one({ field: 'country', op: 'any_of', value: 'DE' }), ctx)).toBe(false);
    expect(matches(one({ field: 'country', op: 'is', value: ['DE'] }), ctx)).toBe(false);
  });
});
