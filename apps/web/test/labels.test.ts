import { describe, expect, it } from 'vitest';
import { describePage } from '../src/experiments/page-rule';
import { platformLabel } from '../src/platforms';

describe('describePage', () => {
  it('writes each page rule as a short pattern', () => {
    expect(describePage({ match: 'all', path: '/' })).toBe('All pages');
    expect(describePage({ match: 'exact', path: '/pricing' })).toBe('/pricing');
    expect(describePage({ match: 'starts_with', path: '/blog' })).toBe('/blog*');
    expect(describePage({ match: 'ends_with', path: '/thanks' })).toBe('*/thanks');
    expect(describePage({ match: 'contains', path: 'promo' })).toBe('*promo*');
  });

  it('shows the path of a rule it does not know', () => {
    expect(describePage({ match: 'regex', path: '^/a' })).toBe('^/a');
  });
});

describe('platformLabel', () => {
  it('names each platform as people write it', () => {
    expect(platformLabel('astro')).toBe('Astro');
    expect(platformLabel('next')).toBe('Next.js');
    expect(platformLabel('webflow')).toBe('Webflow');
    expect(platformLabel('other')).toBe('Other');
  });

  it('shows a platform it does not know as it came', () => {
    expect(platformLabel('hugo')).toBe('hugo');
    expect(platformLabel('constructor')).toBe('constructor');
  });
});
