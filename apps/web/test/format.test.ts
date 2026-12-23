import { describe, expect, it } from 'vitest';
import {
  asSentence,
  formatChance,
  formatCount,
  formatDate,
  formatDays,
  formatRate,
  formatShare,
  formatUplift,
  formatUpliftSize,
  formatWholePercent,
  testDay,
  upliftDirection,
} from '../src/format';

describe('formatting', () => {
  it('formats rates and chances as percents, and missing values as a dash', () => {
    expect(formatRate(0.040_913)).toBe('4.09%');
    expect(formatRate(null)).toBe('—');
    expect(formatChance(0.987)).toBe('98.7%');
    expect(formatChance(0.61)).toBe('61.0%');
    expect(formatChance(null)).toBe('—');
    expect(formatWholePercent(0.95)).toBe('95%');
    expect(formatWholePercent(0.5007)).toBe('50%');
    expect(formatShare(0.500_7)).toBe('50.07');
    expect(formatShare(0.5)).toBe('50.00');
  });

  it('signs an uplift either way, with a true minus sign', () => {
    expect(formatUplift(0.194)).toBe('+19.4%');
    expect(formatUplift(-0.021)).toBe('−2.1%');
    expect(formatUplift(0)).toBe('0.0%');
    expect(formatUplift(null)).toBe('—');
  });

  it('gives the size and direction of an uplift at the precision it shows', () => {
    expect(formatUpliftSize(0.194)).toBe('19.4%');
    expect(formatUpliftSize(-0.098)).toBe('9.8%');
    expect(formatUpliftSize(-0.0004)).toBe('0.0%');
    expect(upliftDirection(0.194)).toBe(1);
    expect(upliftDirection(-0.021)).toBe(-1);
    expect(upliftDirection(0.0004)).toBe(0);
    expect(upliftDirection(-0.0004)).toBe(0);
  });

  it('counts whole days, saying so when there are none', () => {
    expect(formatDays(0)).toBe('Under a day');
    expect(formatDays(1)).toBe('1 day');
    expect(formatDays(14)).toBe('14 days');
    expect(formatDays(1200)).toBe('1,200 days');
  });

  it('groups counts by thousands', () => {
    expect(formatCount(9214)).toBe('9,214');
    expect(formatCount(0)).toBe('0');
  });

  it('dates in the current year leave the year out', () => {
    const now = Date.parse('2026-12-22T21:00:00Z');
    expect(formatDate('2026-12-03T15:00:00Z', now)).toBe('Dec 3');
    expect(formatDate('2025-12-03T15:00:00Z', now)).toBe('Dec 3, 2025');
  });

  it('counts the first day of a test as day 1', () => {
    const startedAt = '2026-12-22T18:28:23.548Z';
    expect(testDay(startedAt, Date.parse('2026-12-22T21:00:00Z'))).toBe(1);
    expect(testDay(startedAt, Date.parse('2026-12-23T18:28:23.548Z'))).toBe(2);
    expect(testDay(startedAt, Date.parse('2027-01-04T18:00:00Z'))).toBe(13);
    expect(testDay(startedAt, Date.parse('2026-12-20T00:00:00Z'))).toBe(1);
  });
});

describe('asSentence', () => {
  it('ends text with a full stop unless it already ends a sentence', () => {
    expect(asSentence('This site already has an experiment with that key')).toBe(
      'This site already has an experiment with that key.',
    );
    expect(asSentence('Naming the outcome beat naming the product.')).toBe(
      'Naming the outcome beat naming the product.',
    );
    expect(asSentence('Did it work?')).toBe('Did it work?');
  });
});
