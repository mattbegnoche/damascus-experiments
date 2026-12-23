import { Button, Dialog, RadioGroup } from '@damascus/ui';
import { type ReactElement, useId, useState } from 'react';
import { declareWinner } from '../../api/mutations';
import type { Analysis, Experiment } from '../../api/schemas';
import { useSaveExperiment } from '../../api/use-api-mutation';
import type { VariantLabel } from '../../results/variant-labels';
import {
  suggestedWinner,
  WINNER_NOTE,
  winnerChoiceDetail,
  winnerSteps,
  winnerTitle,
} from './action-copy';

interface DeclareWinnerDialogProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly experiment: Experiment;
  readonly labels: readonly VariantLabel[];
  /** The primary goal's numbers, once the test has any. */
  readonly analysis: Analysis | undefined;
}

/**
 * Ends a running or paused test with one variant showing to everyone. Picking
 * control stops the test and keeps the page as it was.
 */
export function DeclareWinnerDialog({
  isOpen,
  onClose,
  experiment,
  labels,
  analysis,
}: DeclareWinnerDialogProps): ReactElement {
  const stepsId = useId();
  // Unset until someone picks, so the suggestion follows the latest results.
  const [pick, setPick] = useState<string | null>(null);
  const declare = useSaveExperiment(
    (variant: string) => declareWinner(experiment.id, variant),
    close,
  );
  const controlKey = experiment.variants[0]?.key;
  const winner = pick ?? suggestedWinner(experiment.variants, analysis);
  const isControl = winner === controlKey;
  const winnerLabel = labels.find((label) => label.key === winner);

  function close(): void {
    setPick(null);
    declare.reset();
    onClose();
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={close}
      layout="sheet"
      title={winnerTitle(winnerLabel?.title ?? winner, isControl)}
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => declare.mutate(winner)}
            disabled={declare.isPending}
          >
            {isControl ? 'Keep Control' : 'Declare Winner'}
          </Button>
        </>
      }
    >
      <RadioGroup
        label="Winner"
        options={labels.map((label) => ({
          value: label.key,
          label: label.title,
          description: winnerChoiceDetail(label, label.key === controlKey, analysis),
        }))}
        value={winner}
        onValueChange={setPick}
      />
      <div className="declare-steps">
        <h3 id={stepsId} className="declare-steps__title">
          What Happens Next
        </h3>
        <ol aria-labelledby={stepsId} className="declare-steps__list">
          {winnerSteps(winnerLabel?.title ?? winner, isControl).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="declare-steps__note">{WINNER_NOTE}</p>
      </div>
      {declare.isError && (
        <p role="alert" className="app-dialog-error">
          {declare.error.message}
        </p>
      )}
    </Dialog>
  );
}
