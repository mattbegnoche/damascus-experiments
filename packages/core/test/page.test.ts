import { describe, expect, it } from 'vitest';
import { pageMatches } from '../src/page';

describe('pageMatches', () => {
  it('matches every page when match is "all" or no page is given', () => {
    expect(pageMatches({ match: 'all', path: '/', ignoreQuery: true }, '/anything?x=1')).toBe(true);
    expect(pageMatches(undefined, '/anything')).toBe(true);
  });

  it('matches an exact path, ignoring the query string and a trailing slash', () => {
    const page = { match: 'exact', path: '/pricing', ignoreQuery: true } as const;
    expect(pageMatches(page, '/pricing')).toBe(true);
    expect(pageMatches(page, '/pricing/')).toBe(true);
    expect(pageMatches(page, '/pricing?plan=pro')).toBe(true);
    expect(pageMatches(page, '/pricing/teams')).toBe(false);
  });

  it('matches the root path exactly', () => {
    const page = { match: 'exact', path: '/', ignoreQuery: true } as const;
    expect(pageMatches(page, 'https://acme.com/')).toBe(true);
    expect(pageMatches(page, 'https://acme.com/?utm_source=x')).toBe(true);
    expect(pageMatches(page, 'https://acme.com/about')).toBe(false);
  });

  it('includes the query string when ignoreQuery is false', () => {
    const page = { match: 'exact', path: '/thank-you?plan=pro', ignoreQuery: false } as const;
    expect(pageMatches(page, '/thank-you?plan=pro')).toBe(true);
    expect(pageMatches(page, '/thank-you')).toBe(false);
  });

  it('supports starts_with, contains and ends_with', () => {
    expect(
      pageMatches({ match: 'starts_with', path: '/blog', ignoreQuery: true }, '/blog/post'),
    ).toBe(true);
    expect(pageMatches({ match: 'starts_with', path: '/blog', ignoreQuery: true }, '/docs')).toBe(
      false,
    );
    expect(
      pageMatches({ match: 'contains', path: 'thank', ignoreQuery: true }, '/a/thank-you'),
    ).toBe(true);
    expect(
      pageMatches({ match: 'ends_with', path: '/demo', ignoreQuery: true }, '/book/demo'),
    ).toBe(true);
  });

  it('compares paths without regard to case', () => {
    expect(pageMatches({ match: 'exact', path: '/Pricing', ignoreQuery: true }, '/pricing')).toBe(
      true,
    );
  });

  it('accepts URL objects', () => {
    expect(
      pageMatches({ match: 'exact', path: '/', ignoreQuery: true }, new URL('https://acme.com/')),
    ).toBe(true);
  });
});
