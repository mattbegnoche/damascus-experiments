import { describe, expect, it } from 'vitest';
import { parseState, STATE_HEADER, serializeState } from '../src/state';
import { HERO } from './helpers';

const assignment = { variant: 'b', period: 1, counted: true, forced: false };

describe('request state', () => {
  it('round-trips the assignments', () => {
    expect(STATE_HEADER).toBe('x-dx-state');
    expect(parseState(serializeState(HERO))).toEqual(HERO);
  });

  it('reads an empty state as a page without tests', () => {
    expect(parseState(serializeState({}))).toEqual({});
  });

  it('is null when proxy.ts did not run', () => {
    expect(parseState(null)).toBeNull();
  });

  it.each([
    ['text that is not JSON', '{'],
    ['the wrong shape', '{"assignments":[]}'],
    ['a test key that is not a key', JSON.stringify({ assignments: { 'Not A Key': assignment } })],
    ['a bad variant', JSON.stringify({ assignments: { hero: { ...assignment, variant: 'B!' } } })],
    ['a bad period', JSON.stringify({ assignments: { hero: { ...assignment, period: 0 } } })],
    [
      'an oversized value',
      JSON.stringify({ assignments: { hero: assignment }, padding: 'x'.repeat(9000) }),
    ],
  ])('ignores %s', (_case, value) => {
    expect(parseState(value)).toBeNull();
  });
});
