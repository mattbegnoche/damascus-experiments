import { describe, expect, it } from 'vitest';
import { draftFromIdea, nameFromIdea } from '../src/findings/idea-draft';
import { HERO, HERO_FINDING } from './support/findings';

const IDEA = 'Use outcome-first wording in the pricing page heading';
const NAME_MAX_LENGTH = 120;

describe('nameFromIdea', () => {
  it('names the test after the idea, without a closing full stop', () => {
    expect(nameFromIdea('Try the same angle in the features page heading.')).toBe(
      'Try the same angle in the features page heading',
    );
    expect(nameFromIdea(`  ${IDEA}  `)).toBe(IDEA);
  });

  it('cuts a long idea at a word, inside the length a name can have', () => {
    const name = nameFromIdea(`${'word '.repeat(30)}end`);

    expect(name.length).toBeLessThanOrEqual(NAME_MAX_LENGTH);
    expect(name.endsWith(' word…')).toBe(true);
  });

  it('cuts an idea with no spaces where it must', () => {
    expect(nameFromIdea('x'.repeat(200))).toBe(`${'x'.repeat(NAME_MAX_LENGTH - 1)}…`);
  });
});

describe('draftFromIdea', () => {
  it('starts from the idea, the finished test’s goal and what it taught', () => {
    expect(draftFromIdea(IDEA, HERO, HERO_FINDING)).toEqual({
      name: IDEA,
      hypothesis: 'Builds on “Homepage hero headline”: Naming the outcome beat naming the product.',
      primaryGoal: 'demo-form',
    });
  });

  it('names just the finished test when its finding has no headline', () => {
    const finding = { ...HERO_FINDING, headline: ' ' };

    expect(draftFromIdea(IDEA, HERO, finding).hypothesis).toBe(
      'Builds on “Homepage hero headline”.',
    );
  });
});
