import { Card, DataTable, EmptyState } from '@damascus/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { experimentsQuery, sitesQuery } from '../api/queries';
import { platformLabel } from '../platforms';
import { experimentColumns } from './columns';
import { EMPTY_FILTER_MESSAGES, FILTER_LABELS, filterExperiments } from './filters';

const route = getRouteApi('/app/sites/$siteId');

/** A site's experiments, filtered by status from the sidebar. */
export function ExperimentsPage(): ReactElement {
  const { siteId } = route.useParams();
  const { status } = route.useSearch();
  const { data: sites } = useSuspenseQuery(sitesQuery);
  const { data: experiments } = useSuspenseQuery(experimentsQuery(siteId));
  const site = sites.find((candidate) => candidate.id === siteId);
  const title = FILTER_LABELS[status];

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
      </header>
      {experiments.length === 0 ? (
        <EmptyState
          icon="flask"
          title="No experiments yet"
          description="Create one through your Worker's API, as the self-hosting guide shows. It appears here as a draft until you launch it."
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
    </div>
  );
}
