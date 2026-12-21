import { describe, expect, it } from 'vitest';
import { newId, newVisitorId, randomBase62 } from '../src/ids';
import { VID_PATTERN } from '../src/patterns';
import { idSchema } from '../src/schema/common';

describe('randomBase62', () => {
  it('returns the requested number of base62 characters', () => {
    const value = randomBase62(40);
    expect(value).toMatch(/^[0-9A-Za-z]{40}$/);
  });

  it('does not repeat itself', () => {
    const values = new Set(Array.from({ length: 1_000 }, () => randomBase62(20)));
    expect(values.size).toBe(1_000);
  });

  it('makes long strings in more than one batch of random bytes', () => {
    expect(randomBase62(40_000)).toHaveLength(40_000);
  });

  it('uses the whole alphabet', () => {
    const characters = new Set(randomBase62(20_000));
    expect(characters.size).toBe(62);
  });
});

describe('newId', () => {
  it.each(['workspace', 'site', 'experiment', 'goal'] as const)('makes valid %s IDs', (kind) => {
    expect(idSchema(kind).safeParse(newId(kind)).success).toBe(true);
  });

  it('prefixes each kind', () => {
    expect(newId('workspace')).toMatch(/^ws_/);
    expect(newId('site')).toMatch(/^site_/);
    expect(newId('experiment')).toMatch(/^exp_/);
    expect(newId('goal')).toMatch(/^goal_/);
  });
});

describe('newVisitorId', () => {
  it('makes IDs the visitor cookie accepts', () => {
    expect(newVisitorId()).toMatch(VID_PATTERN);
  });
});
