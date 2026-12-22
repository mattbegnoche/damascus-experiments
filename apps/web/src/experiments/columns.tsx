import type { DataTableColumn } from '@damascus/ui';
import { ExperimentStatusBadge } from '@damascus/ui';
import { Link } from '@tanstack/react-router';
import type { Experiment } from '../api/schemas';
import { formatDate, testDay } from '../format';
import { describePage } from './page-rule';

/** "Day 3" for a running test, counting the day it started as day 1. */
export function runningDetail(experiment: Experiment, now: number): string | undefined {
  return experiment.status === 'running' && experiment.startedAt !== null
    ? `Day ${testDay(experiment.startedAt, now)}`
    : undefined;
}

/** The experiments table's columns, for the site the list shows. */
export function experimentColumns(siteId: string, now: number): DataTableColumn<Experiment>[] {
  return [
    {
      key: 'name',
      header: 'Experiment',
      isRowHeader: true,
      cell: (experiment) => (
        <span className="experiment-cell">
          <Link
            to="/sites/$siteId/experiments/$experimentId"
            params={{ siteId, experimentId: experiment.id }}
            className="experiment-cell__name"
          >
            {experiment.name}
          </Link>
          <code className="experiment-cell__key">{experiment.key}</code>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (experiment) => (
        <ExperimentStatusBadge status={experiment.status} detail={runningDetail(experiment, now)} />
      ),
    },
    {
      key: 'page',
      header: 'Page',
      cell: (experiment) =>
        experiment.page.match === 'all' ? (
          describePage(experiment.page)
        ) : (
          <code className="experiment-page">{describePage(experiment.page)}</code>
        ),
    },
    {
      key: 'started',
      header: 'Started',
      align: 'end',
      cell: (experiment) =>
        experiment.startedAt === null ? 'Not launched' : formatDate(experiment.startedAt, now),
    },
  ];
}
