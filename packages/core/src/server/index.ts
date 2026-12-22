/** Server-side helpers shared by the Astro and Next.js SDKs. */

export type { RequestDecision, RequestInput } from './assign-request';
export { assignForRequest, isLocalHost } from './assign-request';
export { isBot } from './bot';
export type { ConsentDecision, ConsentInput, ConsentReason } from './consent';
export { decideConsent } from './consent';
export {
  CONSENT_COOKIE,
  expireVisitorCookie,
  parseCookies,
  readVisitorId,
  serializeVisitorCookie,
  VID_COOKIE,
  VID_MAX_AGE_SECONDS,
} from './cookies';
export type { Geo } from './geo';
export { geoFromHeaders, mergeGeo, normalizeCountry } from './geo';
export {
  responseHeaders,
  SHARED_CACHE_HEADERS,
  TEST_PAGE_CACHE_CONTROL,
  variantsHeader,
} from './headers';
export type { Logger } from './logger';
export { consoleLogger } from './logger';
export type { ManifestClient, ManifestClientOptions } from './manifest-client';
export { createManifestClient } from './manifest-client';
export type { ResolvedSdkOptions, SdkEnv, SdkOptions, SdkOptionsResult } from './options';
export { resolveSdkOptions } from './options';
export type { RequestContextInput } from './request-context';
export { requestContext } from './request-context';
export type { TrafficSource } from './traffic-source';
export { trafficSource } from './traffic-source';
export type { Assignment, Assignments } from './types';
export type { UserAgentInfo } from './user-agent';
export { parseUserAgent } from './user-agent';
