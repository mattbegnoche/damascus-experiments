import { Icon } from '@damascus/ui/icons';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { goalsQuery } from '../api/queries';
import type { StatusFilter } from '../experiments/filters';
import { StatusNav } from './StatusNav';

interface SiteNavProps {
  readonly siteId: string;
  readonly status: StatusFilter;
}

/** The sidebar's links for one site: its experiments by status, then its setup. */
export function SiteNav({ siteId, status }: SiteNavProps): ReactElement {
  return (
    <nav aria-label="Main" className="app-nav">
      <StatusNav siteId={siteId} status={status} />
      <SetupNav siteId={siteId} />
    </nav>
  );
}

/** The pages that set a site up. Only Conversions exists so far. */
function SetupNav({ siteId }: { readonly siteId: string }): ReactElement {
  const { data: goals } = useQuery(goalsQuery(siteId));

  return (
    <div className="app-nav__group">
      <h2 className="app-nav__heading">Setup</h2>
      <ul className="app-nav__list">
        <li>
          <Link
            to="/sites/$siteId/conversions"
            params={{ siteId }}
            activeOptions={{ includeSearch: false }}
            className="app-nav__link"
          >
            <Icon name="goals" />
            <span className="app-nav__label">Conversions</span>
            {goals && <span className="app-nav__count">{goals.length}</span>}
          </Link>
        </li>
      </ul>
    </div>
  );
}
