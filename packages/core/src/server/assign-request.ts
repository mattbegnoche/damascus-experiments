import { assign, parseForce } from '../assign';
import { CONTROL_KEY } from '../constants';
import { newVisitorId } from '../ids';
import { pageMatches } from '../page';
import type { RuleContext } from '../rules';
import type { Manifest, ManifestExperiment } from '../schema/manifest';
import { isBot } from './bot';
import type { ConsentDecision } from './consent';
import { decideConsent } from './consent';
import {
  CONSENT_COOKIE,
  expireVisitorCookie,
  parseCookies,
  readVisitorId,
  serializeVisitorCookie,
} from './cookies';
import type { Geo } from './geo';
import { geoFromHeaders, mergeGeo } from './geo';
import { responseHeaders } from './headers';
import { requestContext } from './request-context';
import type { Assignment, Assignments } from './types';

export interface RequestInput {
  readonly url: string | URL;
  readonly headers: Headers;
  /** Geo data from the framework adapter, such as Netlify's context.geo. Wins over headers. */
  readonly geo?: Geo;
  readonly now?: Date;
}

export interface RequestDecision {
  readonly assignments: Assignments;
  /** The visitor ID in use, or null when the visitor can't be tracked. */
  readonly vid: string | null;
  /** A Set-Cookie value to add to the response, if any. */
  readonly setCookie: string | null;
  readonly consent: ConsentDecision;
  readonly isBot: boolean;
  /** Headers to set on the response. Empty for pages without tests. */
  readonly headers: Readonly<Record<string, string>>;
}

const LOCAL_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]']);

export function isLocalHost(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname) || hostname.endsWith('.localhost');
}

function decide(
  experiment: ManifestExperiment,
  vid: string | null,
  ctx: RuleContext,
  forced: string | undefined,
): Assignment {
  const control = experiment.variants[0]?.key ?? CONTROL_KEY;
  const base = { period: experiment.period, counted: false, forced: false };
  if (forced && experiment.variants.some((variant) => variant.key === forced)) {
    return { ...base, variant: forced, forced: true };
  }
  if (experiment.status === 'completed') {
    return { ...base, variant: experiment.winner ?? control };
  }
  if (experiment.status !== 'running' || vid === null) {
    return { ...base, variant: control };
  }
  const variant = assign(experiment, vid, ctx);
  return variant === null ? { ...base, variant: control } : { ...base, variant, counted: true };
}

/**
 * The per-request decision both SDKs share: which variant of each test on
 * this page to render, whether the view counts, and the cookie and headers
 * to send back. Never throws for bad input from the visitor.
 */
export function assignForRequest(manifest: Manifest, input: RequestInput): RequestDecision {
  const url = typeof input.url === 'string' ? new URL(input.url) : input.url;
  const cookies = parseCookies(input.headers.get('cookie'));
  const existingVid = readVisitorId(cookies);
  const geo = mergeGeo(geoFromHeaders(input.headers), input.geo);
  const consent = decideConsent({
    settings: manifest.settings,
    country: geo.country,
    isLocal: isLocalHost(url.hostname),
    cookie: cookies[CONSENT_COOKIE],
    gpc: input.headers.get('sec-gpc') === '1',
  });
  const bot = manifest.settings.excludeBots && isBot(input.headers.get('user-agent'));
  const canTrack = consent.allowed && !bot;
  const experiments = manifest.experiments.filter((experiment) =>
    pageMatches(experiment.page, url),
  );
  if (experiments.length === 0) {
    return {
      assignments: {},
      vid: canTrack ? existingVid : null,
      setCookie: null,
      consent,
      isBot: bot,
      headers: {},
    };
  }
  const vid = canTrack ? (existingVid ?? newVisitorId()) : null;
  const ctx = requestContext({
    url,
    headers: input.headers,
    geo,
    now: input.now ?? new Date(),
    isReturning: existingVid !== null,
  });
  const forced = parseForce(url.searchParams);
  const assignments: Assignments = Object.fromEntries(
    experiments.map((experiment) => [
      experiment.key,
      decide(experiment, vid, ctx, forced[experiment.key]),
    ]),
  );
  const secure = url.protocol === 'https:';
  const setCookie = vid
    ? serializeVisitorCookie(vid, { secure })
    : !consent.allowed && existingVid
      ? expireVisitorCookie({ secure })
      : null;
  return {
    assignments,
    vid,
    setCookie,
    consent,
    isBot: bot,
    headers: responseHeaders(assignments),
  };
}
