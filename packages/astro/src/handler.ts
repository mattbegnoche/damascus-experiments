import type { ManifestClient, RequestDecision } from '@damascus/core/server';
import { assignForRequest, consoleLogger, SHARED_CACHE_HEADERS } from '@damascus/core/server';
import type { MiddlewareHandler } from 'astro';
import { netlifyGeo } from './netlify';

/**
 * Copies the response with the decision's headers and cookie. A page with
 * tests loses any header that would let a CDN keep one copy for everyone.
 */
function withDecision(response: Response, decision: RequestDecision): Response {
  const hasTests = Object.keys(decision.assignments).length > 0;
  if (!hasTests && decision.setCookie === null) {
    return response;
  }
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(decision.headers)) {
    headers.set(name, value);
  }
  if (hasTests) {
    for (const name of SHARED_CACHE_HEADERS) {
      headers.delete(name);
    }
  }
  if (decision.setCookie) {
    headers.append('set-cookie', decision.setCookie);
  }
  const { status, statusText } = response;
  return new Response(response.body, { status, statusText, headers });
}

export interface MiddlewareSettings {
  /** True under `astro dev`, where no host tells the site a visitor's country. */
  readonly isDev: boolean;
}

/**
 * Picks each visitor's variants on pages rendered on demand and leaves them in
 * `Astro.locals.damascus`. Prerendered pages are skipped. Trouble here never
 * breaks a page: it renders as if there were no tests.
 */
export function createMiddleware(
  getClient: () => ManifestClient,
  settings: MiddlewareSettings = { isDev: false },
): MiddlewareHandler {
  return async (context, next) => {
    if (context.isPrerendered) {
      return next();
    }
    let decision: RequestDecision;
    try {
      decision = assignForRequest(await getClient().get(), {
        url: context.url,
        headers: context.request.headers,
        geo: netlifyGeo(context.locals),
        isDev: settings.isDev,
      });
    } catch (error) {
      consoleLogger.warn('could not pick variants; rendering without tests', error);
      return next();
    }
    context.locals.damascus = { assignments: decision.assignments, vid: decision.vid };
    return withDecision(await next(), decision);
  };
}
