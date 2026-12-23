import { type UseMutationResult, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useSignInAgain } from '../auth/use-sign-in-again';
import { ApiError } from './client';
import { storeExperiment } from './mutations';
import type { Experiment } from './schemas';

interface ApiMutationOptions<Data, Variables> {
  readonly mutationFn: (variables: Variables) => Promise<Data>;
  /** Runs before the mutation stops pending, so buttons stay busy until the page has the change. */
  readonly onSuccess?: (data: Data) => Promise<void> | void;
}

/**
 * A change sent to the Worker. If the session has run out, the visitor goes
 * to sign in and comes back to this page; any other refusal is the
 * mutation's error, for the page to show.
 */
export function useApiMutation<Data, Variables = void>({
  mutationFn,
  onSuccess,
}: ApiMutationOptions<Data, Variables>): UseMutationResult<Data, Error, Variables> {
  const router = useRouter();
  const signInAgain = useSignInAgain();
  return useMutation<Data, Error, Variables>({
    mutationFn,
    onSuccess: (data) => onSuccess?.(data),
    onError: (error) => {
      if (error instanceof ApiError && error.isUnauthorized) {
        signInAgain(router.state.location.href);
      }
    },
  });
}

/** A change to one experiment, whose saved copy then replaces the one the page shows. */
export function useSaveExperiment<Variables = void>(
  mutationFn: (variables: Variables) => Promise<Experiment>,
  onSaved?: () => void,
): UseMutationResult<Experiment, Error, Variables> {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn,
    onSuccess: async (saved) => {
      await storeExperiment(queryClient, saved);
      onSaved?.();
    },
  });
}
