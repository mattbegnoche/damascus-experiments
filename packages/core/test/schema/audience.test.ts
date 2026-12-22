import { describe, expect, it } from 'vitest';
import { audienceSchema, ruleSchema } from '../../src/schema/audience';

describe('ruleSchema', () => {
  it('needs a parameter name for query rules', () => {
    expect(ruleSchema.safeParse({ field: 'query', op: 'is', value: 'x' }).success).toBe(false);
    expect(
      ruleSchema.safeParse({ field: 'query', param: 'ref', op: 'is', value: 'x' }).success,
    ).toBe(true);
  });

  it('takes no value for exists and not_exists', () => {
    expect(ruleSchema.safeParse({ field: 'gclid', op: 'exists' }).success).toBe(true);
    expect(ruleSchema.safeParse({ field: 'gclid', op: 'exists', value: 'x' }).success).toBe(false);
  });

  it('needs a list for any_of and none_of', () => {
    expect(
      ruleSchema.safeParse({ field: 'country', op: 'any_of', value: ['US', 'CA'] }).success,
    ).toBe(true);
    expect(ruleSchema.safeParse({ field: 'country', op: 'none_of', value: 'US' }).success).toBe(
      false,
    );
  });

  it('needs a number for gt and lt', () => {
    expect(ruleSchema.safeParse({ field: 'hour', op: 'gt', value: 17 }).success).toBe(true);
    expect(ruleSchema.safeParse({ field: 'hour', op: 'lt', value: '17' }).success).toBe(false);
  });

  it('needs text for the other operators', () => {
    expect(ruleSchema.safeParse({ field: 'path', op: 'starts_with', value: '/blog' }).success).toBe(
      true,
    );
    expect(ruleSchema.safeParse({ field: 'path', op: 'is', value: 3 }).success).toBe(false);
    expect(ruleSchema.safeParse({ field: 'path', op: 'is' }).success).toBe(false);
  });

  it('rejects unknown fields and operators', () => {
    expect(ruleSchema.safeParse({ field: 'mood', op: 'is', value: 'x' }).success).toBe(false);
    // Nothing can count a visitor's visits yet, so a rule on it would keep everyone out.
    expect(ruleSchema.safeParse({ field: 'visits', op: 'gt', value: 2 }).success).toBe(false);
    expect(ruleSchema.safeParse({ field: 'path', op: 'matches', value: 'x' }).success).toBe(false);
  });
});

describe('audienceSchema', () => {
  it('allows at most 20 rules', () => {
    const rules = Array.from({ length: 21 }, () => ({ field: 'gclid', op: 'exists' }));
    expect(audienceSchema.safeParse({ match: 'all', rules }).success).toBe(false);
  });
});
