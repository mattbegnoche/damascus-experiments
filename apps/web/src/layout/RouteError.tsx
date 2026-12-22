import { Button, EmptyState } from '@damascus/ui';
import { useQueryClient, useQueryErrorResetBoundary } from '@tanstack/react-query';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { useRouter } from '@tanstack/react-router';
import { type ReactElement, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { SIGNED_OUT, sessionQuery } from '../api/queries';
import { SIGN_IN_PATH } from '../paths';
import { PendingPage } from './PendingPage';

/** Shown for errors that aren't the Worker's own messages, such as a bug in this app. */
const APP_FAILURE_MESSAGE = 'Something in the app went wrong. Try again, or reload the page.';

/**
 * Stands in for a page whose data didn't load. A run-out session goes back
 * to sign-in, returning here after; anything else can be tried again.
 */
export function RouteError({ error }: ErrorComponentProps): ReactElement {
  const router = useRouter();
  const queryClient = useQueryClient();
  const queryErrorReset = useQueryErrorResetBoundary();
  // The page that failed, read once: the address changes as soon as sign-in starts loading.
  const [returnTo] = useState(() => router.state.location.href);
  const isSignedOut = error instanceof ApiError && error.isUnauthorized;

  useEffect(() => {
    // Lets queries that failed while rendering fetch again on the next try.
    queryErrorReset.reset();
  }, [queryErrorReset]);

  useEffect(() => {
    if (isSignedOut) {
      queryClient.setQueryData(sessionQuery.queryKey, SIGNED_OUT);
      void router.navigate({ to: SIGN_IN_PATH, search: { redirect: returnTo }, replace: true });
    }
  }, [isSignedOut, returnTo, queryClient, router]);

  if (isSignedOut) {
    return <PendingPage />;
  }
  return (
    <div className="app-page">
      <EmptyState
        icon="warning"
        title="This page didn't load"
        description={error instanceof ApiError ? error.message : APP_FAILURE_MESSAGE}
        actions={
          <Button icon="refresh" onClick={() => void router.invalidate()}>
            Try Again
          </Button>
        }
      />
    </div>
  );
}
