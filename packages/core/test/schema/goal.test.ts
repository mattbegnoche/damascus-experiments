import { describe, expect, it } from 'vitest';
import { goalDefinitionSchema, goalInputSchema } from '../../src/schema/goal';

describe('goalInputSchema', () => {
  it('accepts a click goal with no selector and fills in defaults', () => {
    const goal = goalInputSchema.parse({
      key: 'view-all-works',
      name: 'View all works',
      type: 'click',
      settings: {},
    });
    expect(goal).toEqual({
      key: 'view-all-works',
      name: 'View all works',
      type: 'click',
      count: 'once',
      settings: { page: { match: 'all', path: '/', ignoreQuery: true } },
    });
  });

  it('accepts each of the six goal types', () => {
    const goals = [
      { type: 'click', settings: { selector: '#hero a.cta' } },
      { type: 'submit', settings: { selector: '#wf-form-demo' } },
      { type: 'pageview', settings: { page: { match: 'contains', path: '/thank-you' } } },
      { type: 'scroll', settings: { depth: 75, page: { match: 'starts_with', path: '/blog' } } },
      { type: 'time', settings: { seconds: 60 } },
      { type: 'code', settings: { event: 'trial_started' } },
    ];
    for (const goal of goals) {
      const result = goalInputSchema.safeParse({ key: 'goal-key', name: 'Goal', ...goal });
      expect(result.success, goal.type).toBe(true);
    }
  });

  it('defaults form goals to successful submissions only, and time goals to active time', () => {
    const submit = goalInputSchema.parse({
      key: 'demo',
      name: 'Demo',
      type: 'submit',
      settings: {},
    });
    const time = goalInputSchema.parse({
      key: 'engaged',
      name: 'Engaged',
      type: 'time',
      settings: { seconds: 60 },
    });
    expect(submit.type === 'submit' && submit.settings.successOnly).toBe(true);
    expect(time.type === 'time' && time.settings.activeOnly).toBe(true);
  });

  it('needs a page for page view goals', () => {
    const result = goalInputSchema.safeParse({
      key: 'thanks',
      name: 'Thanks',
      type: 'pageview',
      settings: {},
    });
    expect(result.success).toBe(false);
  });

  it('only allows the five scroll depths from the editor', () => {
    const goal = (depth: number) => ({
      key: 'read',
      name: 'Read',
      type: 'scroll',
      settings: { depth },
    });
    expect(goalInputSchema.safeParse(goal(75)).success).toBe(true);
    expect(goalInputSchema.safeParse(goal(60)).success).toBe(false);
  });

  it('checks event names for code goals', () => {
    const goal = (event: string) => ({
      key: 'trial',
      name: 'Trial',
      type: 'code',
      settings: { event },
    });
    expect(goalInputSchema.safeParse(goal('checkout.done')).success).toBe(true);
    expect(goalInputSchema.safeParse(goal('has space')).success).toBe(false);
  });

  it('rejects an unknown type, a bad key, a negative value and unknown fields', () => {
    const base = { key: 'ok', name: 'Ok', type: 'click', settings: {} };
    expect(goalInputSchema.safeParse({ ...base, type: 'hover' }).success).toBe(false);
    expect(goalInputSchema.safeParse({ ...base, key: 'Not_OK' }).success).toBe(false);
    expect(goalInputSchema.safeParse({ ...base, value: -1 }).success).toBe(false);
    expect(goalInputSchema.safeParse({ ...base, colour: 'red' }).success).toBe(false);
  });

  it('accepts a value and "every time" counting', () => {
    const goal = goalInputSchema.parse({
      key: 'buy',
      name: 'Buy',
      type: 'code',
      count: 'every',
      value: 49,
      settings: { event: 'buy' },
    });
    expect(goal.count).toBe('every');
    expect(goal.value).toBe(49);
  });
});

describe('goalDefinitionSchema', () => {
  it('drops fields it does not know, so older SDKs accept newer manifests', () => {
    const goal = goalDefinitionSchema.parse({
      key: 'cta',
      name: 'CTA',
      type: 'click',
      count: 'once',
      settings: {},
      addedLater: 1,
    });
    expect(goal).not.toHaveProperty('addedLater');
  });
});
