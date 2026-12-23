import { describe, expect, it } from 'vitest';
import {
  clickHint,
  convertSnippet,
  draftFromGoal,
  keyFromName,
  NEW_DRAFT,
  usageCount,
  usedInLabel,
  validateDraft,
} from '../src/conversions/goal-form';
import { EXPERIMENTS, RUNNING } from './support/fixtures';
import { CLICK_GOAL, CODE_GOAL, SCROLL_GOAL } from './support/goals';

const ALL_PAGES = { match: 'all', path: '/', ignoreQuery: true } as const;

describe('keyFromName', () => {
  it('turns a name into a key', () => {
    expect(keyFromName('View All Click')).toBe('view-all-click');
    expect(keyFromName('  Café signup!  ')).toBe('cafe-signup');
    expect(keyFromName('Read 75% of a blog post')).toBe('read-75-of-a-blog-post');
  });

  it('is empty when the name has no letters or digits', () => {
    expect(keyFromName('')).toBe('');
    expect(keyFromName(' — ')).toBe('');
  });

  it('stops at 63 characters without a dash at the end', () => {
    const key = keyFromName(`${'a'.repeat(62)} b`);
    expect(key).toBe('a'.repeat(62));
  });
});

describe('draftFromGoal and validateDraft', () => {
  it('sends a saved goal back unchanged', () => {
    for (const goal of [CLICK_GOAL, CODE_GOAL, SCROLL_GOAL]) {
      const { id: _id, siteId: _siteId, ...input } = goal;
      expect(validateDraft(draftFromGoal(goal))).toEqual({ ok: true, input });
    }
  });

  it('starts a new goal as a click on any page, counted once', () => {
    const draft = { ...NEW_DRAFT, name: 'Signup click', key: 'signup-click' };
    expect(validateDraft(draft)).toEqual({
      ok: true,
      input: {
        key: 'signup-click',
        name: 'Signup click',
        type: 'click',
        settings: { page: ALL_PAGES },
        count: 'once',
      },
    });
  });

  it('builds the settings of each type', () => {
    const base = { ...NEW_DRAFT, name: 'Goal', key: 'goal' };
    const blog = { match: 'starts_with', path: '/blog', ignoreQuery: true } as const;
    const cases = [
      [
        { type: 'click', selector: ' .hero a ' },
        { selector: '.hero a', page: ALL_PAGES },
      ],
      [
        { type: 'submit', successOnly: false },
        { successOnly: false, page: ALL_PAGES },
      ],
      [{ type: 'pageview', page: blog }, { page: blog }],
      [
        { type: 'scroll', depth: 90 },
        { depth: 90, page: ALL_PAGES },
      ],
      [
        { type: 'time', seconds: '45', activeOnly: false },
        { seconds: 45, activeOnly: false, page: ALL_PAGES },
      ],
      [{ type: 'code', event: 'trial_started' }, { event: 'trial_started' }],
    ] as const;
    for (const [changes, settings] of cases) {
      const result = validateDraft({ ...base, ...changes });
      expect(result).toEqual({
        ok: true,
        input: { key: 'goal', name: 'Goal', type: changes.type, settings, count: 'once' },
      });
    }
  });

  it('sends a value only when there is one', () => {
    const draft = {
      ...NEW_DRAFT,
      name: 'Goal',
      key: 'goal',
      count: 'every',
      value: '49.5',
    } as const;
    expect(validateDraft(draft)).toMatchObject({
      ok: true,
      input: { count: 'every', value: 49.5 },
    });
    expect(validateDraft({ ...draft, value: ' ' })).toMatchObject({ ok: true });
    expect(validateDraft({ ...draft, value: ' ' })).not.toHaveProperty('input.value');
  });

  it('says what is wrong with each field', () => {
    const result = validateDraft({
      ...NEW_DRAFT,
      name: ' ',
      key: 'Not A Key',
      type: 'time',
      seconds: '1.5',
      value: '-1',
    });
    expect(result).toEqual({
      ok: false,
      errors: {
        name: 'Give it a name',
        key: 'Use 1 to 63 lowercase letters, digits and dashes, starting with a letter or digit',
        seconds: 'Use a whole number of seconds from 1 to 3,600.',
        value: 'Use a number from 0 to 1,000,000,000, or leave it empty.',
      },
    });
  });

  it('needs a path unless the goal listens on every page', () => {
    const draft = {
      ...NEW_DRAFT,
      name: 'Thanks',
      key: 'thanks',
      type: 'pageview',
      page: { match: 'contains', path: ' ', ignoreQuery: true },
    } as const;
    expect(validateDraft(draft)).toEqual({
      ok: false,
      errors: { path: 'Enter a path, such as /thank-you.' },
    });
  });

  it('keeps selectors and paths to the lengths the API takes', () => {
    const draft = {
      ...NEW_DRAFT,
      name: 'Long',
      key: 'long',
      selector: `.${'a'.repeat(500)}`,
      page: { match: 'starts_with', path: `/${'a'.repeat(512)}`, ignoreQuery: true },
    } as const;
    expect(validateDraft(draft)).toEqual({
      ok: false,
      errors: { selector: 'Use at most 500 characters.', path: 'Use at most 512 characters.' },
    });
  });

  it('needs an event name for a programmatic goal', () => {
    const draft = { ...NEW_DRAFT, name: 'Trial', key: 'trial', type: 'code' } as const;
    expect(validateDraft(draft)).toEqual({
      ok: false,
      errors: { event: 'Give the event a name.' },
    });
    expect(validateDraft({ ...draft, event: 'trial started' })).toEqual({
      ok: false,
      errors: { event: 'Use letters, digits, _ . : or -' },
    });
  });
});

describe('usage', () => {
  it('counts the tests that measure a goal, as primary or secondary', () => {
    expect(usageCount(CLICK_GOAL, EXPERIMENTS)).toBe(EXPERIMENTS.length);
    expect(usageCount(CODE_GOAL, EXPERIMENTS)).toBe(0);
    const measuresTrials = { ...RUNNING, secondaryGoals: [CODE_GOAL.key] };
    expect(usageCount(CODE_GOAL, [measuresTrials])).toBe(1);
  });

  it('says how many tests use a goal', () => {
    expect(usedInLabel(0)).toBe('used in 0 tests');
    expect(usedInLabel(1)).toBe('used in 1 test');
    expect(usedInLabel(3)).toBe('used in 3 tests');
  });
});

describe('platform help', () => {
  it('names the attribute each platform marks a clicked element with', () => {
    expect(clickHint('astro', 'hero-cta')).toBe('Or add data-dx-goal="hero-cta" to the element.');
    expect(clickHint('next', '')).toBe('Or add data-dx-goal="your-key" to the element.');
    expect(clickHint('webflow', 'hero-cta')).toBe(
      'Or give the element dx-goal="hero-cta" in the Webflow Designer.',
    );
  });

  it('shows how to fire a programmatic goal from each platform', () => {
    expect(convertSnippet('astro', 'trial_started', 49)).toBe(
      "import { convert } from '@damascus/astro/client';\n\nconvert('trial_started', { value: 49 });",
    );
    expect(convertSnippet('next', 'signup', undefined)).toBe(
      "import { convert } from '@damascus/next/client';\n\nconvert('signup');",
    );
    expect(convertSnippet('other', '', undefined)).toBe(
      "import { convert } from '@damascus/browser';\n\nconvert('event_name');",
    );
    expect(convertSnippet('webflow', 'demo', undefined)).toBe("damascus.convert('demo');");
  });
});
