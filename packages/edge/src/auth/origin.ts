import type { Context } from 'hono';
import { ApiError } from '../errors';

const SAFE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS']);
/** `none` is a typed address or a bookmark, which no other site can trigger. */
const ALLOWED_FETCH_SITES: ReadonlySet<string> = new Set(['same-origin', 'none']);

/**
 * Requests that rely on the session cookie must come from the web app this
 * Worker serves. Browsers say where a request comes from in Sec-Fetch-Site, and
 * send Origin with every request that can change something, so another site's
 * page fails one check or the other and can't act with the cookie (CSRF).
 */
export function requireSameOrigin(c: Context): void {
  const fetchSite = c.req.header('sec-fetch-site');
  const isFromOtherSite = fetchSite !== undefined && !ALLOWED_FETCH_SITES.has(fetchSite);
  const isForeignChange =
    !SAFE_METHODS.has(c.req.method) && c.req.header('origin') !== new URL(c.req.url).origin;
  if (isFromOtherSite || isForeignChange) {
    throw new ApiError(
      403,
      'cross_origin',
      'Signed-in requests must come from the web app on this Worker',
    );
  }
}
