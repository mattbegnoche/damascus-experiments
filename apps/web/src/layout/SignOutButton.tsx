import { Button } from '@damascus/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { forgetSignedInData, SIGNED_OUT, sessionQuery, signOut } from '../api/queries';
import { SIGN_IN_PATH } from '../paths';

/** Clears the session cookie, then the data fetched with it. */
export function SignOutButton(): ReactElement {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: signOut,
    onSuccess: async () => {
      queryClient.setQueryData(sessionQuery.queryKey, SIGNED_OUT);
      await navigate({ to: SIGN_IN_PATH, replace: true });
      // Only once the pages that show it are gone, so none of them refetches it.
      forgetSignedInData(queryClient);
    },
  });

  return (
    <div className="app-sign-out">
      <Button variant="plain" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
        Sign Out
      </Button>
      {mutation.isError && (
        <p role="alert" className="app-sign-out__error">
          {`Couldn't sign out: ${mutation.error.message}`}
        </p>
      )}
    </div>
  );
}
