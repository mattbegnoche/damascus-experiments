import type { ManifestClient, RequestDecision } from '@damascus/core/server';
import { assignForRequest, consoleLogger, VID_COOKIE } from '@damascus/core/server';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { STATE_HEADER, serializeState } from './state';

export type DamascusProxy = (request: NextRequest) => Promise<NextResponse>;

/** A Cookie header with the visitor ID set to `vid`, or taken out when it is null. */
function withVisitorId(header: string | null, vid: string | null): string {
  const others = (header ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part !== '' && part.split('=', 1)[0]?.trim() !== VID_COOKIE);
  return [...others, ...(vid ? [`${VID_COOKIE}=${vid}`] : [])].join('; ');
}

/**
 * The request headers the app sees: the visitor's, never with a state header of
 * their own, plus this request's variants. The cookie matches the response's
 * Set-Cookie, so code that reads dx_vid sees a new visitor's ID at once.
 */
function upstreamHeaders(request: NextRequest, decision: RequestDecision | null): Headers {
  const headers = new Headers(request.headers);
  headers.delete(STATE_HEADER);
  if (decision === null) {
    return headers;
  }
  headers.set(STATE_HEADER, serializeState(decision.assignments));
  if (decision.setCookie !== null) {
    const cookie = withVisitorId(request.headers.get('cookie'), decision.vid);
    if (cookie === '') {
      headers.delete('cookie');
    } else {
      headers.set('cookie', cookie);
    }
  }
  return headers;
}

function respond(request: NextRequest, decision: RequestDecision | null): NextResponse {
  const response = NextResponse.next({ request: { headers: upstreamHeaders(request, decision) } });
  if (decision === null) {
    return response;
  }
  for (const [name, value] of Object.entries(decision.headers)) {
    response.headers.set(name, value);
  }
  if (decision.setCookie !== null) {
    response.headers.append('set-cookie', decision.setCookie);
  }
  return response;
}

/** Sends every request on without tests, for a proxy whose options are wrong. */
export function passThrough(request: NextRequest): NextResponse {
  return respond(request, null);
}

export interface ProxySettings {
  /** True under `next dev`, where no host tells the site a visitor's country. */
  readonly isDev: boolean;
}

/**
 * Picks each visitor's variants for the requested page. Trouble here never
 * breaks a page: it renders as if there were no tests.
 */
export function createProxy(
  getClient: () => ManifestClient,
  settings: ProxySettings = { isDev: false },
): DamascusProxy {
  return async (request) => {
    try {
      const decision = assignForRequest(await getClient().get(), {
        url: request.url,
        headers: request.headers,
        isDev: settings.isDev,
      });
      return respond(request, decision);
    } catch (error) {
      consoleLogger.warn('could not pick variants; rendering without tests', error);
      return passThrough(request);
    }
  };
}
