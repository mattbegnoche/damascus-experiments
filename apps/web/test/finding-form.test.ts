import { describe, expect, it } from 'vitest';
import {
  draftFromFinding,
  type FindingDraft,
  validateFindingDraft,
} from '../src/findings/finding-form';
import { HERO_FINDING } from './support/findings';

const DRAFT: FindingDraft = { headline: '', learned: '', next: '', tags: '' };

function lines(count: number): string {
  return Array.from({ length: count }, (_, index) => `Point ${index + 1}`).join('\n');
}

function tags(count: number): string {
  return Array.from({ length: count }, (_, index) => `Tag ${index + 1}`).join(', ');
}

describe('the finding form', () => {
  it('puts each point on a line of its own and the tags on one line', () => {
    expect(draftFromFinding(HERO_FINDING)).toEqual({
      headline: 'Naming the outcome beat naming the product.',
      learned:
        'Outcome-first wording works in the homepage hero.\nPhone visitors responded more than desktop visitors.',
      next: 'Use outcome-first wording in the pricing page heading',
      tags: 'Headlines, Homepage',
    });
  });

  it('keeps one point per line and each tag once', () => {
    expect(
      validateFindingDraft({
        headline: '  Naming the outcome won.  ',
        learned: ' First point \r\n\n  Second point\n',
        next: '',
        tags: 'Headlines, homepage,, headlines , Homepage',
      }),
    ).toEqual({
      ok: true,
      input: {
        headline: 'Naming the outcome won.',
        learned: ['First point', 'Second point'],
        next: [],
        tags: ['Headlines', 'homepage'],
      },
    });
  });

  it('keeps the most a finding can hold', () => {
    const result = validateFindingDraft({
      headline: 'h'.repeat(200),
      learned: lines(10),
      next: 'n'.repeat(500),
      tags: `${tags(11)}, ${'t'.repeat(32)}`,
    });
    expect(result.ok).toBe(true);
  });

  it.each<[string, Partial<FindingDraft>, Record<string, string>]>([
    ['a long headline', { headline: 'h'.repeat(201) }, { headline: 'Use at most 200 characters.' }],
    ['too many points', { learned: lines(11) }, { learned: 'Use at most 10 lines.' }],
    [
      'a long idea',
      { next: `Short idea\n${'n'.repeat(501)}` },
      { next: 'Use at most 500 characters on a line.' },
    ],
    ['too many tags', { tags: tags(13) }, { tags: 'Use at most 12 tags.' }],
    [
      'a long tag',
      { tags: `Homepage, ${'t'.repeat(33)}` },
      { tags: 'Use at most 32 characters in a tag.' },
    ],
  ])('refuses %s', (_name, changes, errors) => {
    expect(validateFindingDraft({ ...DRAFT, ...changes })).toEqual({ ok: false, errors });
  });

  it('says what is wrong with each field, once', () => {
    expect(
      validateFindingDraft({
        ...DRAFT,
        headline: 'h'.repeat(201),
        learned: `${'l'.repeat(501)}\n${'l'.repeat(502)}`,
        tags: tags(13),
      }),
    ).toEqual({
      ok: false,
      errors: {
        headline: 'Use at most 200 characters.',
        learned: 'Use at most 500 characters on a line.',
        tags: 'Use at most 12 tags.',
      },
    });
  });
});
