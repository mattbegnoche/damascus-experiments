import { EmptyState, ExperimentStatusBadge } from '@damascus/ui';
import { Icon } from '@damascus/ui/icons';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';
import { experimentsQuery } from '../api/queries';
import type { Experiment } from '../api/schemas';
import { FindingsTab } from '../findings/FindingsTab';
import { formatDate } from '../format';
import { NotFoundPage } from '../layout/NotFoundPage';
import { ExperimentResults } from '../results/ExperimentResults';
import { labelVariants } from '../results/variant-labels';
import { ExperimentActions } from './actions/ExperimentActions';
import { runningDetail } from './columns';
import { ExperimentTabs } from './ExperimentTabs';
import { describePage } from './page-rule';
import { TrafficSplitCard } from './TrafficSplitCard';
import { type ExperimentTab, ranAndEnded } from './tabs';

const route = getRouteApi('/app/sites/$siteId/experiments/$experimentId');
const BACK_ICON_SIZE = 15;

/** "/pricing · 50% of visitors · started Dec 3": where the test runs, for whom and since when. */
function summarize(experiment: Experiment, now: number): string {
  const started =
    experiment.startedAt === null
      ? 'not launched'
      : `started ${formatDate(experiment.startedAt, now)}`;
  return [describePage(experiment.page), `${experiment.traffic}% of visitors`, started].join(' · ');
}

/** What a test that never launched says in place of results. */
function NotLaunched({ experiment }: { readonly experiment: Experiment }): ReactElement {
  return experiment.status === 'archived' ? (
    <EmptyState
      icon="flask"
      title="Never launched"
      description="This test was archived before it launched, so it has no results."
    />
  ) : (
    <EmptyState
      icon="flask"
      title="Not launched yet"
      description="Add the test to your site's code, then launch it here. It starts right away, and you can pause it at any time."
    />
  );
}

/** One experiment: its status, its results once launched, and how its traffic is split. */
export function ExperimentPage(): ReactElement {
  const { siteId, experimentId } = route.useParams();
  const { data: experiments } = useSuspenseQuery(experimentsQuery(siteId));
  const experiment = experiments.find((candidate) => candidate.id === experimentId);
  if (!experiment) {
    // The loader checked, so only a refetch that no longer has it lands here.
    return <NotFoundPage />;
  }
  // Keyed, so each test's page opens on its own section.
  return <ExperimentView key={experiment.id} experiment={experiment} />;
}

interface ExperimentViewProps {
  readonly experiment: Experiment;
}

/**
 * A test that ran and ended opens on what it taught, with its results a tab
 * away. Which tab opens is settled when the page opens, so declaring a
 * winner here keeps the results in view.
 */
function ExperimentView({ experiment }: ExperimentViewProps): ReactElement {
  const { tab } = route.useSearch();
  const [opensOnFindings] = useState(() => ranAndEnded(experiment));
  const hasTabs = ranAndEnded(experiment);
  const defaultTab: ExperimentTab = opensOnFindings ? 'findings' : 'results';
  const current: ExperimentTab = hasTabs ? (tab ?? defaultTab) : 'results';
  const now = Date.now();
  const labels = labelVariants(experiment.variants);

  return (
    <div className="app-page">
      <header className="app-page__header">
        <Link
          to="/sites/$siteId"
          params={{ siteId: experiment.siteId }}
          className="dx-button app-back"
          data-variant="neutral"
          data-icon-only="true"
          aria-label="All Experiments"
        >
          <Icon name="back" size={BACK_ICON_SIZE} />
        </Link>
        <div className="app-page__heading">
          <div className="app-page__title-row">
            <h1 className="app-page__title">{experiment.name}</h1>
            <ExperimentStatusBadge
              status={experiment.status}
              detail={runningDetail(experiment, now)}
            />
          </div>
          <p className="app-page__caption">{summarize(experiment, now)}</p>
        </div>
        {hasTabs && <ExperimentTabs current={current} />}
        <ExperimentActions experiment={experiment} labels={labels} />
      </header>
      {current === 'findings' ? (
        <FindingsTab experiment={experiment} labels={labels} />
      ) : (
        <>
          {experiment.periodStartedAt === null ? (
            <NotLaunched experiment={experiment} />
          ) : (
            <ExperimentResults experiment={experiment} labels={labels} />
          )}
          <TrafficSplitCard variants={experiment.variants} labels={labels} />
        </>
      )}
    </div>
  );
}
