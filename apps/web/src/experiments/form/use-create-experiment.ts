import type { ExperimentInput } from '@damascus/core';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ApiError } from '../../api/client';
import {
  addExperiment,
  changeStatus,
  createExperiment,
  storeExperiment,
} from '../../api/mutations';
import type { Experiment } from '../../api/schemas';
import { useApiMutation } from '../../api/use-api-mutation';

export interface Submission {
  readonly input: ExperimentInput;
  /** Launch it right after saving it. */
  readonly launch: boolean;
}

/** A test that saved as a draft but didn't launch, and why. */
export interface UnlaunchedDraft {
  readonly experiment: Experiment;
  readonly reason: string;
}

interface SubmitResult {
  readonly saved: Experiment;
  readonly launchError: Error | null;
}

/**
 * Saves a new test, and launches it if asked, then opens its page. A test
 * that saved but didn't launch goes to `onUnlaunched`, so the sheet can offer
 * to try again without saving it twice.
 */
export function useCreateExperiment(
  siteId: string,
  onUnlaunched: (draft: UnlaunchedDraft) => void,
) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function open(experiment: Experiment): Promise<void> {
    await navigate({
      to: '/sites/$siteId/experiments/$experimentId',
      params: { siteId, experimentId: experiment.id },
    });
  }

  const submit = useApiMutation({
    mutationFn: async ({ input, launch }: Submission): Promise<SubmitResult> => {
      const saved = await createExperiment(siteId, input);
      if (!launch) {
        return { saved, launchError: null };
      }
      try {
        return { saved: await changeStatus(saved.id, 'launch'), launchError: null };
      } catch (error) {
        // A session that ran out goes to sign in, like any other change.
        if (error instanceof ApiError && error.isUnauthorized) {
          throw error;
        }
        return { saved, launchError: error instanceof Error ? error : new Error(String(error)) };
      }
    },
    onSuccess: async ({ saved, launchError }) => {
      addExperiment(queryClient, saved);
      if (launchError) {
        onUnlaunched({ experiment: saved, reason: launchError.message });
        return;
      }
      await storeExperiment(queryClient, saved);
      await open(saved);
    },
  });

  const relaunch = useApiMutation({
    mutationFn: (experiment: Experiment) => changeStatus(experiment.id, 'launch'),
    onSuccess: async (launched) => {
      await storeExperiment(queryClient, launched);
      await open(launched);
    },
  });

  return { submit, relaunch, open };
}
