import { Card, ExperimentStatusBadge, SplitBar } from '@damascus/ui';
import { Icon } from '@damascus/ui/icons';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { type ReactElement, useId } from 'react';
import { experimentsQuery } from '../api/queries';
import type { Experiment } from '../api/schemas';
import { formatDate } from '../format';
import { NotFoundPage } from '../layout/NotFoundPage';
import { runningDetail } from './columns';
import { describePage } from './page-rule';

const route = getRouteApi('/app/sites/$siteId/experiments/$experimentId');
const BACK_ICON_SIZE = 13;

/** "/pricing · 50% of visitors · started Dec 3": where the test runs, for whom and since when. */
function summarize(experiment: Experiment, now: number): string {
  const started =
    experiment.startedAt === null
      ? 'not launched'
      : `started ${formatDate(experiment.startedAt, now)}`;
  return [describePage(experiment.page), `${experiment.traffic}% of visitors`, started].join(' · ');
}

/** One experiment: its status, where it runs and how its traffic is split. */
export function ExperimentPage(): ReactElement {
  const { siteId, experimentId } = route.useParams();
  const { data: experiments } = useSuspenseQuery(experimentsQuery(siteId));
  const splitTitleId = useId();
  const experiment = experiments.find((candidate) => candidate.id === experimentId);
  if (!experiment) {
    // The loader checked, so only a refetch that no longer has it lands here.
    return <NotFoundPage />;
  }
  const now = Date.now();

  return (
    <div className="app-page">
      <Link to="/sites/$siteId" params={{ siteId }} className="app-back">
        <Icon name="back" size={BACK_ICON_SIZE} />
        All Experiments
      </Link>
      <header className="app-page__header">
        <div className="app-page__title-row">
          <h1 className="app-page__title">{experiment.name}</h1>
          <ExperimentStatusBadge
            status={experiment.status}
            detail={runningDetail(experiment, now)}
          />
        </div>
        <p className="app-page__caption">{summarize(experiment, now)}</p>
      </header>
      <Card as="section" aria-labelledby={splitTitleId}>
        <h2 id={splitTitleId} className="app-card__title">
          Traffic Split
        </h2>
        <SplitBar
          segments={experiment.variants.map((variant) => ({
            key: variant.key,
            label: variant.name,
            share: variant.weight,
          }))}
        />
      </Card>
    </div>
  );
}
