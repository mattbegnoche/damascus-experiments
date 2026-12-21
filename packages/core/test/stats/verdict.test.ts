import { describe, expect, it } from 'vitest';
import type { VerdictInput } from '../../src/stats/verdict';
import { verdict } from '../../src/stats/verdict';

const DAY = 86_400_000;
const startedAt = Date.parse('2026-12-01T00:00:00Z');

const input = (days: number, counts: Array<[number, number]>): VerdictInput => ({
  variants: counts.map(([visitors, conversions], index) => ({
    key: String.fromCharCode(97 + index),
    visitors,
    conversions,
  })),
  startedAt,
  now: startedAt + days * DAY,
});

describe('verdict', () => {
  it('waits for 7 days even when one variant is far ahead', () => {
    const result = verdict(
      input(5, [
        [10_000, 300],
        [10_000, 400],
      ]),
    );
    expect(result).toMatchObject({
      status: 'waiting',
      leader: 'b',
      shouldStop: false,
      days: 5,
      daysRemaining: 2,
    });
    expect(result.conditions).toEqual({ chance: true, days: false, conversions: true });
  });

  it('waits for 300 conversions per variant and estimates the days left', () => {
    const result = verdict(
      input(9, [
        [3_061, 147],
        [3_059, 150],
      ]),
    );
    expect(result).toMatchObject({
      status: 'waiting',
      leader: 'b',
      minConversions: 147,
      daysRemaining: 9,
    });
    expect(result.chance).toBeGreaterThan(0.5);
    expect(result.chance).toBeLessThan(0.7);
    expect(result.conditions).toEqual({ chance: false, days: true, conversions: false });
  });

  it('uses whichever minimum takes longer', () => {
    expect(
      verdict(
        input(3, [
          [5_000, 200],
          [5_000, 210],
        ]),
      ).daysRemaining,
    ).toBe(4);
  });

  it('cannot estimate the days left before any conversions', () => {
    expect(
      verdict(
        input(2, [
          [400, 0],
          [400, 0],
        ]),
      ).daysRemaining,
    ).toBeNull();
  });

  it('has no winner yet when the leader is under 95%', () => {
    const result = verdict(
      input(10, [
        [10_000, 300],
        [10_000, 320],
      ]),
    );
    expect(result).toMatchObject({ status: 'no_winner_yet', shouldStop: false, daysRemaining: 0 });
  });

  it('calls a likely winner between 95% and 99%', () => {
    const result = verdict(
      input(10, [
        [10_000, 300],
        [10_000, 349],
      ]),
    );
    expect(result).toMatchObject({ status: 'likely_winner', leader: 'b', shouldStop: false });
    expect(result.chance).toBeGreaterThanOrEqual(0.95);
    expect(result.chance).toBeLessThan(0.99);
  });

  it('stops at 99%', () => {
    const result = verdict(
      input(10, [
        [10_000, 300],
        [10_000, 400],
      ]),
    );
    expect(result).toMatchObject({ status: 'winner', leader: 'b', shouldStop: true });
  });

  it('names control when the variant is clearly worse', () => {
    const result = verdict(
      input(10, [
        [10_000, 400],
        [10_000, 300],
      ]),
    );
    expect(result).toMatchObject({ status: 'winner', leader: 'a', shouldStop: true });
  });

  it('uses chance to be best with three variants', () => {
    const result = verdict(
      input(14, [
        [10_000, 300],
        [10_000, 310],
        [10_000, 420],
      ]),
    );
    expect(result).toMatchObject({ status: 'winner', leader: 'c' });
  });

  it('names no leader before there is any difference', () => {
    expect(
      verdict(
        input(1, [
          [0, 0],
          [0, 0],
        ]),
      ).leader,
    ).toBeNull();
  });

  it('has nothing to say about a test with no variants', () => {
    expect(verdict({ variants: [], startedAt, now: startedAt })).toMatchObject({
      status: 'waiting',
      leader: null,
      chance: 0,
      minConversions: 0,
    });
  });

  it('accepts ISO dates and Date objects', () => {
    const result = verdict({
      variants: [
        { key: 'a', visitors: 10, conversions: 1 },
        { key: 'b', visitors: 10, conversions: 1 },
      ],
      startedAt: '2026-12-01T00:00:00Z',
      now: new Date('2026-12-08T12:00:00Z'),
    });
    expect(result.days).toBe(7);
  });
});
