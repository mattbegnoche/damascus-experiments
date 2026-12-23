import { describe, expect, it } from 'vitest';
import { responseHeaders, SHARED_CACHE_HEADERS, variantsHeader } from '../../src/server/headers';

const assignments = {
  'homepage-hero': { variant: 'b', period: 1, counted: true, forced: false },
  'pricing-layout': { variant: 'a', period: 2, counted: false, forced: false },
};

describe('variantsHeader', () => {
  it('lists each test and its variant', () => {
    expect(variantsHeader(assignments)).toBe('homepage-hero=b, pricing-layout=a');
  });
});

describe('responseHeaders', () => {
  it('names the variants and keeps shared caches from storing the page', () => {
    expect(responseHeaders(assignments)).toEqual({
      'x-dx-variants': 'homepage-hero=b, pricing-layout=a',
      'server-timing': 'dx;desc="homepage-hero=b, pricing-layout=a"',
      'cache-control': 'private, no-cache',
    });
  });

  it('adds nothing to pages without tests', () => {
    expect(responseHeaders({})).toEqual({});
  });

  it('lists the CDN cache headers a test page must not carry', () => {
    expect(SHARED_CACHE_HEADERS).toContain('netlify-cdn-cache-control');
    expect(SHARED_CACHE_HEADERS).toContain('cdn-cache-control');
  });
});
