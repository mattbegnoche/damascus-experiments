import { useSuspenseQuery } from '@tanstack/react-query';
import { Outlet, useParams, useSearch } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { sitesQuery } from '../api/queries';
import { SignOutButton } from './SignOutButton';
import { SitePicker } from './SitePicker';
import { StatusNav } from './StatusNav';

/** The sidebar, and the page beside it, for everything behind sign-in. */
export function AppShell(): ReactElement {
  const { data: sites } = useSuspenseQuery(sitesQuery);
  const { siteId } = useParams({ strict: false });
  const { status = 'all' } = useSearch({ strict: false });
  const site = sites.find((candidate) => candidate.id === siteId);

  return (
    <div className="app-shell">
      <div className="app-sidebar">
        <p className="app-sidebar__brand">Damascus</p>
        {sites.length > 0 && <SitePicker sites={sites} siteId={site?.id} status={status} />}
        {site && <StatusNav siteId={site.id} status={status} />}
        <div className="app-sidebar__footer">
          <SignOutButton />
        </div>
      </div>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
