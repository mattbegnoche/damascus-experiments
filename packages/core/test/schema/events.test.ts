import { describe, expect, it } from 'vitest';
import { eventBatchSchema, MAX_EVENTS } from '../../src/schema/events';

const batch = {
  s: 'site_abcdefghijklmnopqrst',
  v: 'Vb3kq9ZrT2xLmN8pQwE4sA',
  e: [
    { t: 'x', k: 'homepage-aa', b: 'b', p: 1 },
    { t: 'c', g: 'view-all-works' },
    { t: 'c', g: 'trial', n: 49 },
  ],
  d: 'mobile',
  u: '/',
};

describe('eventBatchSchema', () => {
  it('accepts exposures and conversions', () => {
    expect(eventBatchSchema.parse(batch)).toEqual(batch);
  });

  it(`accepts at most ${MAX_EVENTS} events, and at least one`, () => {
    const many = Array.from({ length: MAX_EVENTS + 1 }, () => ({ t: 'c', g: 'cta' }));
    expect(eventBatchSchema.safeParse({ ...batch, e: many }).success).toBe(false);
    expect(eventBatchSchema.safeParse({ ...batch, e: [] }).success).toBe(false);
  });

  it('rejects a bad site ID, visitor ID, variant key or period', () => {
    expect(eventBatchSchema.safeParse({ ...batch, s: 'nope' }).success).toBe(false);
    expect(eventBatchSchema.safeParse({ ...batch, v: 'short' }).success).toBe(false);
    expect(
      eventBatchSchema.safeParse({ ...batch, e: [{ t: 'x', k: 'k', b: 'B', p: 1 }] }).success,
    ).toBe(false);
    expect(
      eventBatchSchema.safeParse({ ...batch, e: [{ t: 'x', k: 'k', b: 'b', p: 0 }] }).success,
    ).toBe(false);
  });

  it('rejects negative values and unknown event types', () => {
    expect(eventBatchSchema.safeParse({ ...batch, e: [{ t: 'c', g: 'g', n: -5 }] }).success).toBe(
      false,
    );
    expect(eventBatchSchema.safeParse({ ...batch, e: [{ t: 'z', g: 'g' }] }).success).toBe(false);
  });
});
