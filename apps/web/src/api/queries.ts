import type { QueryClient } from '@tanstack/react-query';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { ApiError, apiRequest, workerRequest } from './client';
import type { SessionInfo } from './schemas';
import {
  conversionCountSchema,
  experimentSchema,
  findingSchema,
  goalSchema,
  healthSchema,
  resultsSchema,
  sessionSchema,
  signedInSchema,
  signedOutSchema,
  siteSchema,
} from './schemas';

const SESSION_STALE_MS = 5 * 60 * 1000;
const HEALTH_CHECK_MS = 60 * 1000;
const SESSION_KEY = 'session';

export const SIGNED_OUT: SessionInfo = { signedIn: false, expiresAt: null };

/** Whether this browser is signed in. A 401 is an answer here, not an error. */
async function fetchSession(): Promise<SessionInfo> {
  try {
    return await apiRequest('/session', sessionSchema);
  } catch (error) {
    if (error instanceof ApiError && error.isUnauthorized) {
      return SIGNED_OUT;
    }
    throw error;
  }
}

/** An ID as one segment of an API path. */
export function segment(id: string): string {
  return encodeURIComponent(id);
}

export const sessionQuery = queryOptions({
  queryKey: [SESSION_KEY],
  queryFn: fetchSession,
  staleTime: SESSION_STALE_MS,
});

/** Whether the Worker answers, checked every minute while the app is open. */
export const healthQuery = queryOptions({
  queryKey: ['health'],
  queryFn: () => workerRequest('/health', healthSchema),
  refetchInterval: HEALTH_CHECK_MS,
});

export const sitesQuery = queryOptions({
  queryKey: ['sites'],
  queryFn: () => apiRequest('/sites', z.array(siteSchema)),
});

export function experimentsQuery(siteId: string) {
  return queryOptions({
    queryKey: ['sites', siteId, 'experiments'],
    queryFn: () => apiRequest(`/sites/${segment(siteId)}/experiments`, z.array(experimentSchema)),
  });
}

/** The conversions a site's tests can measure. */
export function goalsQuery(siteId: string) {
  return queryOptions({
    queryKey: ['sites', siteId, 'goals'],
    queryFn: () => apiRequest(`/sites/${segment(siteId)}/goals`, z.array(goalSchema)),
  });
}

/** How many conversions each goal counted in the last 30 days. Goals with none are left out. */
export function conversionCountsQuery(siteId: string) {
  return queryOptions({
    queryKey: ['sites', siteId, 'conversion-counts'],
    queryFn: () =>
      apiRequest(`/sites/${segment(siteId)}/conversion-counts`, z.array(conversionCountSchema)),
  });
}

/** A launched experiment's results for its current period, per goal. */
export function resultsQuery(experimentId: string) {
  return queryOptions({
    queryKey: ['experiments', experimentId, 'results'],
    queryFn: () => apiRequest(`/experiments/${segment(experimentId)}/results`, resultsSchema),
  });
}

/** What people wrote about one test. A test nobody has written about gets a blank one. */
export function findingQuery(experimentId: string) {
  return queryOptions({
    queryKey: ['experiments', experimentId, 'finding'],
    queryFn: () => apiRequest(`/experiments/${segment(experimentId)}/finding`, findingSchema),
  });
}

/** Every write-up on a site's tests, most recently saved first. */
export function siteFindingsQuery(siteId: string) {
  return queryOptions({
    queryKey: ['sites', siteId, 'findings'],
    queryFn: () => apiRequest(`/sites/${segment(siteId)}/findings`, z.array(findingSchema)),
  });
}

/** Swaps the API token for the Worker's session cookie. The token isn't kept anywhere. */
export function signIn(token: string): Promise<{ expiresAt: string }> {
  return apiRequest('/session', signedInSchema, { method: 'POST', body: { token } });
}

export async function signOut(): Promise<void> {
  await apiRequest('/session', signedOutSchema, { method: 'DELETE' });
}

/** Drops everything fetched while signed in, keeping only the session's own state. */
export function forgetSignedInData(queryClient: QueryClient): void {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY });
}
