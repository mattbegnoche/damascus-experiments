import { EmptyState } from '@damascus/ui';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';

/** For an address inside the app that leads nowhere, such as a deleted test. */
export function NotFoundPage(): ReactElement {
  return (
    <div className="app-page">
      <EmptyState
        icon="search"
        title="Nothing at this address"
        description="The link may be old, or what it pointed to was deleted."
        actions={
          <Link to="/" className="dx-button" data-variant="neutral">
            Go to Experiments
          </Link>
        }
      />
    </div>
  );
}

/** The same page for an address outside every route, where there is no sidebar. */
export function RootNotFoundPage(): ReactElement {
  return (
    <main className="app-centered">
      <NotFoundPage />
    </main>
  );
}
