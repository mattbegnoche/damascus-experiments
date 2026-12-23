import type { IconName } from '@damascus/ui/icons';
import { Icon } from '@damascus/ui/icons';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { experimentsQuery } from '../api/queries';
import type { FilterCounts, StatusFilter } from '../experiments/filters';
import { countByFilter, FILTER_LABELS, visibleFilters } from '../experiments/filters';

const FILTER_ICONS: Readonly<Record<StatusFilter, IconName>> = {
  all: 'all',
  running: 'running',
  draft: 'drafts',
  completed: 'completed',
  archived: 'box',
};

const NO_COUNTS: FilterCounts = { all: 0, running: 0, draft: 0, completed: 0, archived: 0 };

interface StatusNavProps {
  readonly siteId: string;
  readonly status: StatusFilter;
}

/** The sidebar's experiment filters for one site, each with its count. */
export function StatusNav({ siteId, status }: StatusNavProps): ReactElement {
  const { data: experiments } = useQuery(experimentsQuery(siteId));
  const counts = experiments === undefined ? undefined : countByFilter(experiments);

  return (
    <nav aria-label="Main" className="app-nav">
      <div className="app-nav__group">
        <h2 className="app-nav__heading">Experiments</h2>
        <ul className="app-nav__list">
          {visibleFilters(counts ?? NO_COUNTS, status).map((filter) => (
            <li key={filter}>
              <Link
                to="/sites/$siteId"
                params={{ siteId }}
                search={{ status: filter }}
                activeOptions={{ exact: true }}
                className="app-nav__link"
              >
                <Icon name={FILTER_ICONS[filter]} />
                <span className="app-nav__label">{FILTER_LABELS[filter]}</span>
                {counts && <span className="app-nav__count">{counts[filter]}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
