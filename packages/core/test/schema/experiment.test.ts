import { describe, expect, it } from 'vitest';
import {
  declareWinnerSchema,
  experimentInputSchema,
  experimentUpdateSchema,
} from '../../src/schema/experiment';

const validExperiment = {
  key: 'homepage-aa',
  name: 'Homepage A/A',
  page: { match: 'exact', path: '/' },
  variants: [
    { key: 'a', name: 'Control', weight: 50 },
    { key: 'b', name: 'Copy of control', weight: 50 },
  ],
  primaryGoal: 'view-all-works',
};

describe('experimentInputSchema', () => {
  it('fills in the type, traffic, audience and secondary goals', () => {
    const experiment = experimentInputSchema.parse(validExperiment);
    expect(experiment).toMatchObject({
      type: 'ab',
      traffic: 100,
      audience: null,
      secondaryGoals: [],
      page: { match: 'exact', path: '/', ignoreQuery: true },
    });
  });

  it('requires control to come first with the key "a"', () => {
    const variants = [
      { key: 'b', name: 'B', weight: 50 },
      { key: 'a', name: 'A', weight: 50 },
    ];
    expect(experimentInputSchema.safeParse({ ...validExperiment, variants }).success).toBe(false);
  });

  it('rejects duplicate variant keys', () => {
    const variants = [
      { key: 'a', name: 'A', weight: 50 },
      { key: 'a', name: 'A again', weight: 50 },
    ];
    expect(experimentInputSchema.safeParse({ ...validExperiment, variants }).success).toBe(false);
  });

  it('requires weights that add up to 100', () => {
    const variants = [
      { key: 'a', name: 'A', weight: 50 },
      { key: 'b', name: 'B', weight: 40 },
    ];
    expect(experimentInputSchema.safeParse({ ...validExperiment, variants }).success).toBe(false);
  });

  it('needs between two and eight variants', () => {
    const one = [{ key: 'a', name: 'A', weight: 100 }];
    const nine = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((key, index) => ({
      key,
      name: key,
      weight: index === 0 ? 20 : 10,
    }));
    expect(experimentInputSchema.safeParse({ ...validExperiment, variants: one }).success).toBe(
      false,
    );
    expect(experimentInputSchema.safeParse({ ...validExperiment, variants: nine }).success).toBe(
      false,
    );
  });

  it('only accepts A/B tests this round', () => {
    expect(experimentInputSchema.safeParse({ ...validExperiment, type: 'split' }).success).toBe(
      false,
    );
  });

  it('rejects traffic outside 0 to 100 and unknown fields', () => {
    expect(experimentInputSchema.safeParse({ ...validExperiment, traffic: 101 }).success).toBe(
      false,
    );
    expect(experimentInputSchema.safeParse({ ...validExperiment, traffik: 50 }).success).toBe(
      false,
    );
  });

  it('validates the audience rules', () => {
    const audience = { match: 'all', rules: [{ field: 'device', op: 'any_of', value: 'mobile' }] };
    expect(experimentInputSchema.safeParse({ ...validExperiment, audience }).success).toBe(false);
  });
});

describe('experimentUpdateSchema', () => {
  it('never fills in defaults, so a partial update leaves other fields alone', () => {
    expect(experimentUpdateSchema.parse({ name: 'Renamed' })).toEqual({ name: 'Renamed' });
  });

  it('still checks the variants when they change', () => {
    const variants = [
      { key: 'a', name: 'A', weight: 70 },
      { key: 'b', name: 'B', weight: 20 },
    ];
    expect(experimentUpdateSchema.safeParse({ variants }).success).toBe(false);
  });

  it('needs at least one field', () => {
    expect(experimentUpdateSchema.safeParse({}).success).toBe(false);
  });
});

describe('declareWinnerSchema', () => {
  it('takes a variant key', () => {
    expect(declareWinnerSchema.parse({ variant: 'b' })).toEqual({ variant: 'b' });
    expect(declareWinnerSchema.safeParse({ variant: 'B!' }).success).toBe(false);
  });
});
