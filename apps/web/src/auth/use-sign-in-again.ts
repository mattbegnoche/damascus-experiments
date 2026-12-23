import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useCallback } from 'react';
import { SIGNED_OUT, sessionQuery } from '../api/queries';
import { SIGN_IN_PATH } from '../paths';

/**
 * Sends a visitor whose session ran out to sign in, coming back to
 * `returnTo` after. The app treats the session as gone from then on.
 */
export function useSignInAgain(): (returnTo: string) => void {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useCallback(
    (returnTo: string) => {
      queryClient.setQueryData(sessionQuery.queryKey, SIGNED_OUT);
      void router.navigate({ to: SIGN_IN_PATH, search: { redirect: returnTo }, replace: true });
    },
    [queryClient, router],
  );
}
