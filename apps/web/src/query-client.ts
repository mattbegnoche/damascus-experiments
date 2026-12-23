import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api/client';

const MAX_RETRIES = 2;
const STALE_MS = 30 * 1000;
const FIRST_SERVER_ERROR = 500;

/** Retries only what might work a second time: no answer at all, or a server error. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  const mightPass =
    !(error instanceof ApiError) || error.status === 0 || error.status >= FIRST_SERVER_ERROR;
  return mightPass && failureCount < MAX_RETRIES;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: shouldRetry, staleTime: STALE_MS } },
  });
}
