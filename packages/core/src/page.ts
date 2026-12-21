import type { PageMatch } from './schema/page';

const BASE = 'http://damascus.invalid';

function trimTrailingSlash(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

function target(url: URL, ignoreQuery: boolean): string {
  const path = trimTrailingSlash(url.pathname);
  return (ignoreQuery ? path : `${path}${url.search}`).toLowerCase();
}

function pattern(page: PageMatch): string {
  const parsed = new URL(page.path, BASE);
  return target(parsed, page.ignoreQuery);
}

/**
 * Whether a URL is one of the pages an experiment or goal applies to. Paths are
 * compared without regard to case or a trailing slash; the query string counts
 * only when `ignoreQuery` is false. No page, or `match: "all"`, means every page.
 */
export function pageMatches(page: PageMatch | null | undefined, url: string | URL): boolean {
  if (!page || page.match === 'all') {
    return true;
  }
  const actual = target(typeof url === 'string' ? new URL(url, BASE) : url, page.ignoreQuery);
  if (page.match === 'contains') {
    return actual.includes(page.path.toLowerCase());
  }
  const expected = pattern(page);
  switch (page.match) {
    case 'exact':
      return actual === expected;
    case 'starts_with':
      return actual.startsWith(expected);
    case 'ends_with':
      return actual.endsWith(expected);
    default:
      return false;
  }
}
