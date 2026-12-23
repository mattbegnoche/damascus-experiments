import { Button } from '@damascus/ui';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';
import {
  changeStatus,
  deleteDraft,
  forgetExperiment,
  type StatusAction,
} from '../../api/mutations';
import { resultsQuery, sitesQuery } from '../../api/queries';
import type { Experiment } from '../../api/schemas';
import { useApiMutation, useSaveExperiment } from '../../api/use-api-mutation';
import { primaryGoal } from '../../results/goals';
import type { VariantLabel } from '../../results/variant-labels';
import { titlesByKey } from '../../results/variant-labels';
import { EditDetailsDialog } from '../form/EditDetailsDialog';
import { EditExperimentSheet } from '../form/EditExperimentSheet';
import { archiveCopy, deleteDraftCopy } from './action-copy';
import { ConfirmDialog } from './ConfirmDialog';
import { DeclareWinnerDialog } from './DeclareWinnerDialog';

type OpenDialog = 'edit' | 'winner' | 'archive' | 'delete' | null;

interface ExperimentActionsProps {
  readonly experiment: Experiment;
  readonly labels: readonly VariantLabel[];
}

interface StatusButtonsProps {
  readonly experiment: Experiment;
  readonly isBusy: boolean;
  readonly run: (action: StatusAction) => void;
  readonly open: (dialog: Exclude<OpenDialog, null>) => void;
}

/** The buttons a test's status allows, the main one last. Archived tests have none. */
function StatusButtons({ experiment, isBusy, run, open }: StatusButtonsProps): ReactElement | null {
  switch (experiment.status) {
    case 'draft':
      return (
        <>
          <Button onClick={() => open('delete')}>Delete Draft…</Button>
          <Button variant="primary" icon="play" onClick={() => run('launch')} disabled={isBusy}>
            Launch
          </Button>
        </>
      );
    case 'running':
      return (
        <>
          <Button icon="pause" onClick={() => run('pause')} disabled={isBusy}>
            Pause
          </Button>
          <Button variant="primary" icon="trophy" onClick={() => open('winner')}>
            Declare Winner…
          </Button>
        </>
      );
    case 'paused':
      return (
        <>
          <Button onClick={() => open('archive')}>Archive…</Button>
          <Button icon="trophy" onClick={() => open('winner')}>
            Declare Winner…
          </Button>
          <Button variant="primary" icon="play" onClick={() => run('resume')} disabled={isBusy}>
            Resume
          </Button>
        </>
      );
    case 'completed':
      return <Button onClick={() => open('archive')}>Archive…</Button>;
    case 'archived':
      return null;
  }
}

interface EditorProps {
  readonly experiment: Experiment;
  readonly onClose: () => void;
}

/**
 * What Edit Test opens: every field for a draft or a launched test, and only
 * the name and hypothesis for one that has finished.
 */
function Editor({ experiment, onClose }: EditorProps): ReactElement | null {
  const { data: sites } = useSuspenseQuery(sitesQuery);
  const site = sites.find((candidate) => candidate.id === experiment.siteId);
  if (experiment.status === 'completed' || experiment.status === 'archived') {
    return <EditDetailsDialog isOpen onClose={onClose} experiment={experiment} />;
  }
  return site ? (
    <EditExperimentSheet isOpen onClose={onClose} site={site} experiment={experiment} />
  ) : null;
}

/**
 * Edits, launches, pauses, resumes, ends and removes a test, asking first
 * when it can't be undone.
 */
export function ExperimentActions({ experiment, labels }: ExperimentActionsProps): ReactElement {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const { data: results } = useQuery({
    ...resultsQuery(experiment.id),
    enabled: experiment.periodStartedAt !== null,
  });
  const statusChange = useSaveExperiment((action: StatusAction) =>
    changeStatus(experiment.id, action),
  );
  const archive = useSaveExperiment(() => changeStatus(experiment.id, 'archive'), closeDialog);
  const removal = useApiMutation({
    mutationFn: () => deleteDraft(experiment.id),
    onSuccess: async () => {
      // Away from the page first, so it never shows the draft as missing.
      await navigate({ to: '/sites/$siteId', params: { siteId: experiment.siteId } });
      forgetExperiment(queryClient, experiment.siteId, experiment.id);
    },
  });

  function closeDialog(): void {
    setOpenDialog(null);
    archive.reset();
    removal.reset();
  }

  return (
    <>
      <div className="app-page__actions">
        <Button onClick={() => setOpenDialog('edit')}>Edit Test</Button>
        <StatusButtons
          experiment={experiment}
          isBusy={statusChange.isPending}
          run={(action) => statusChange.mutate(action)}
          open={setOpenDialog}
        />
      </div>
      {statusChange.isError && (
        <p role="alert" className="app-action-error">
          {statusChange.error.message}
        </p>
      )}
      {openDialog === 'edit' && <Editor experiment={experiment} onClose={closeDialog} />}
      <DeclareWinnerDialog
        isOpen={openDialog === 'winner'}
        onClose={closeDialog}
        experiment={experiment}
        labels={labels}
        analysis={results ? primaryGoal(results)?.analysis : undefined}
      />
      <ConfirmDialog
        isOpen={openDialog === 'archive'}
        onClose={closeDialog}
        copy={archiveCopy(experiment, titlesByKey(labels))}
        confirmLabel="Archive Test"
        onConfirm={() => archive.mutate()}
        isPending={archive.isPending}
        error={archive.error?.message ?? null}
      />
      <ConfirmDialog
        isOpen={openDialog === 'delete'}
        onClose={closeDialog}
        copy={deleteDraftCopy(experiment)}
        confirmLabel="Delete Draft"
        onConfirm={() => removal.mutate()}
        isPending={removal.isPending}
        error={removal.error?.message ?? null}
      />
    </>
  );
}
