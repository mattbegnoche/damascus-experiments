import { Button, Card } from '@damascus/ui';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { type ReactElement, useState } from 'react';
import { findingQuery, resultsQuery, sitesQuery } from '../api/queries';
import type { Experiment } from '../api/schemas';
import { ExperimentSheet } from '../experiments/form/ExperimentSheet';
import { primaryGoal } from '../results/goals';
import type { VariantLabel } from '../results/variant-labels';
import { EditFindingDialog } from './EditFindingDialog';
import { FindingCard } from './FindingCard';
import { FindingInspector } from './FindingInspector';
import type { FindingFacts } from './finding-copy';
import type { FindingField } from './finding-form';
import { draftFromIdea } from './idea-draft';
import './findings.css';

interface FindingsTabProps {
  readonly experiment: Experiment;
  readonly labels: readonly VariantLabel[];
}

interface UnavailableProps {
  readonly isError: boolean;
  readonly onRetry: () => void;
}

/** In place of the finding while it loads, or after it failed to. */
function FindingUnavailable({ isError, onRetry }: UnavailableProps): ReactElement {
  return (
    <Card className="finding-unavailable">
      {isError ? (
        <>
          <p role="alert" className="finding-unavailable__message">
            Couldn't load the finding.
          </p>
          <Button onClick={onRetry}>Try Again</Button>
        </>
      ) : (
        <p className="finding-unavailable__message">Loading the finding…</p>
      )}
    </Card>
  );
}

/**
 * What a test that ran and ended taught: the finding people wrote, beside
 * the numbers it rests on, with the tests it relates to.
 */
export function FindingsTab({ experiment, labels }: FindingsTabProps): ReactElement {
  const finding = useQuery(findingQuery(experiment.id));
  const { data: results } = useSuspenseQuery(resultsQuery(experiment.id));
  // The field the edit sheet opens on, while it's open.
  const [editing, setEditing] = useState<FindingField | null>(null);
  // Each opening starts the sheet afresh from the saved finding.
  const [openings, setOpenings] = useState(0);
  const { data: sites } = useSuspenseQuery(sitesQuery);
  const site = sites.find((candidate) => candidate.id === experiment.siteId);
  // The idea a new test is being drafted from, while the New Experiment sheet is open.
  const [draftIdea, setDraftIdea] = useState<string | null>(null);

  if (!finding.data) {
    return <FindingUnavailable isError={finding.isError} onRetry={() => void finding.refetch()} />;
  }

  function edit(field: FindingField): void {
    setOpenings((count) => count + 1);
    setEditing(field);
  }

  const facts: FindingFacts = {
    experiment,
    labels,
    goal: primaryGoal(results),
    periodStartedAt: results.experiment.periodStartedAt,
  };
  return (
    <div className="findings">
      <FindingCard
        facts={facts}
        finding={finding.data}
        onEdit={() => edit('headline')}
        onDraft={site ? setDraftIdea : undefined}
      />
      <FindingInspector facts={facts} finding={finding.data} onEditTags={() => edit('tags')} />
      <EditFindingDialog
        key={openings}
        isOpen={editing !== null}
        onClose={() => setEditing(null)}
        siteId={experiment.siteId}
        finding={finding.data}
        focusField={editing ?? 'headline'}
      />
      {site && draftIdea !== null && (
        <ExperimentSheet
          isOpen
          onClose={() => setDraftIdea(null)}
          site={site}
          initial={draftFromIdea(draftIdea, experiment, finding.data)}
        />
      )}
    </div>
  );
}
