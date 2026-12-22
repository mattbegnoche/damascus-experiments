/**
 * @damascus/browser: the runtime the Astro and Next.js SDKs start on every page.
 * It sends exposures for the test markers the server rendered, and conversions
 * for the site's goals. It sends nothing at all without the `dx_vid` cookie,
 * which the site's server sets only when the visitor may be tracked.
 */
import { CONSENT_COOKIE, VID_COOKIE, VID_MAX_AGE_SECONDS, VID_PATTERN } from '@damascus/core';
import { readCookie, writeCookie } from './cookies';
import { report } from './debug';
import type { Runtime, RuntimeOptions } from './runtime';
import { createRuntime } from './runtime';
import { forgetSeen } from './store';

export type InitOptions = RuntimeOptions;

export interface ConvertOptions {
  /** From 0 to 1,000,000,000, such as an order total. Other values are dropped. */
  readonly value?: number;
}

const HTTP_URL = /^https?:\/\/[^/]/;
/** convert() calls kept until init(); React runs a child's effects before its parent's. */
const MAX_EARLY = 50;

let runtime: Runtime | undefined;
let isInitialized = false;
let early: ReadonlyArray<readonly [string, number | undefined]> = [];

/** Starts tracking this page. Later calls do nothing. */
export function init(options: InitOptions): void {
  if (isInitialized) {
    return;
  }
  isInitialized = true;
  // Typed as required, but a plain-JavaScript caller may pass nothing: never throw into the page.
  const { site = '', endpoint = '' }: Partial<InitOptions> = options ?? {};
  const vid = readCookie(VID_COOKIE);
  const consent = readCookie(CONSENT_COOKIE);
  report('init', { site, visitor: vid ?? null, consent: consent ?? null });
  if (!vid || !VID_PATTERN.test(vid) || consent === '0') {
    report('no visitor ID, or consent declined: nothing is sent');
  } else if (!HTTP_URL.test(endpoint)) {
    report('endpoint must be an http(s) URL', endpoint);
  } else {
    runtime = createRuntime({ site, endpoint: endpoint.replace(/\/+$/, '') }, vid);
    for (const [event, value] of early) {
      runtime.convert(event, value);
    }
  }
  early = [];
}

/** Counts the page now showing. The SDKs call it after each client-side navigation. */
export function scan(): void {
  runtime?.scan();
}

/**
 * Counts exposures for test markers added since the page was counted, such as
 * an <Experiment> streamed in after a client-side navigation. Each test and
 * period is still counted once.
 */
export function countExposures(): void {
  runtime?.expose();
}

/** Counts a code goal: every goal whose event is `event`. */
export function convert(event: string, options: ConvertOptions = {}): void {
  if (runtime) {
    runtime.convert(event, options.value);
  } else if (!isInitialized) {
    early = [...early, [event, options.value] as const].slice(-MAX_EARLY);
  }
}

/**
 * Records the visitor's choice for a consent banner. Declining stops tracking
 * at once and deletes the visitor ID; accepting takes effect on the next page
 * the server renders, which then sets a visitor ID.
 */
export function consent(isGranted: boolean): void {
  writeCookie(CONSENT_COOKIE, isGranted ? '1' : '0', VID_MAX_AGE_SECONDS);
  if (isGranted) {
    return;
  }
  writeCookie(VID_COOKIE, '', 0);
  forgetSeen();
  runtime?.stop();
  runtime = undefined;
  early = [];
}
