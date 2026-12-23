import { Button, Card, DataTable, EmptyState } from '@damascus/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';
import { experimentsQuery, sitesQuery } from '../api/queries';
import { platformLabel } from '../platforms';
import { experimentColumns } from './columns';
import { EMPTY_FILTER_MESSAGES, FILTER_LABELS, filterExperiments } from './filters';
import { ExperimentSheet } from './form/ExperimentSheet';

const route = getRouteApi('/app/sites/$siteId');

/** A site's experiments, filtered by status from the sidebar. */
export function ExperimentsPage(): ReactElement {
  const { siteId } = route.useParams();
  const { status } = route.useSearch();
  const { data: sites } = useSuspenseQuery(sitesQuery);
  const { data: experiments } = useSuspenseQuery(experimentsQuery(siteId));
  const [isCreating, setIsCreating] = useState(false);
  // Each opening starts the sheet afresh.
  const [openings, setOpenings] = useState(0);
  const site = sites.find((candidate) => candidate.id === siteId);
  const title = FILTER_LABELS[status];

  function create(): void {
    setOpenings((count) => count + 1);
    setIsCreating(true);
  }

  return (
    <div className="app-page">
      <header className="app-page__header">
        <div className="app-page__heading">
          <h1 className="app-page__title">{title}</h1>
          {site && (
            <p className="app-page__caption">
              {`${site.name} · ${site.domain} on ${platformLabel(site.platform)}`}
            </p>
          )}
        </div>
        {site && (
          <div className="app-page__actions">
            <Button variant="primary" icon="plus" onClick={create}>
              New Experiment
            </Button>
          </div>
        )}
      </header>
      {experiments.length === 0 ? (
        <EmptyState
          icon="flask"
          title="No experiments yet"
          description="Choose a page, the versions to show on it and the goal that decides the winner. A test stays a draft until you launch it."
          actions={
            site && (
              <Button icon="plus" onClick={create}>
                New Experiment
              </Button>
            )
          }
        />
      ) : (
        <Card padding="none">
          <DataTable
            caption={site ? `${title} on ${site.domain}` : title}
            columns={experimentColumns(siteId, Date.now())}
            rows={filterExperiments(experiments, status)}
            getRowKey={(experiment) => experiment.id}
            emptyMessage={EMPTY_FILTER_MESSAGES[status]}
          />
        </Card>
      )}
      {site && (
        <ExperimentSheet
          key={openings}
          isOpen={isCreating}
          onClose={() => setIsCreating(false)}
          site={site}
        />
      )}
    </div>
  );
}
