import type { Assignments } from './types';

/**
 * Caching headers a page with tests must not carry: each tells a CDN to keep
 * one copy for everyone, whatever Cache-Control says.
 */
export const SHARED_CACHE_HEADERS = [
  'cdn-cache-control',
  'netlify-cdn-cache-control',
  'cloudflare-cdn-cache-control',
  'vercel-cdn-cache-control',
  'surrogate-control',
] as const;

/** Browsers may keep the page but must check back; shared caches must not store it. */
export const TEST_PAGE_CACHE_CONTROL = 'private, no-cache';

/** `homepage-hero=b, pricing-layout=a` (Plan 13). */
export function variantsHeader(assignments: Assignments): string {
  return Object.entries(assignments)
    .map(([key, assignment]) => `${key}=${assignment.variant}`)
    .join(', ');
}

/** Response headers for a page with tests: which variants were served, and no shared caching. */
export function responseHeaders(assignments: Assignments): Readonly<Record<string, string>> {
  if (Object.keys(assignments).length === 0) {
    return {};
  }
  const variants = variantsHeader(assignments);
  return {
    'x-dx-variants': variants,
    'server-timing': `dx;desc="${variants}"`,
    'cache-control': TEST_PAGE_CACHE_CONTROL,
  };
}
