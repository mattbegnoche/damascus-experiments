import { EmptyState } from '@damascus/ui';
import type { ReactElement } from 'react';

/** The first page after signing in to a Worker that has no sites yet. */
export function NoSitesPage(): ReactElement {
  return (
    <div className="app-page">
      <header className="app-page__header">
        <h1 className="app-page__title">Welcome to Damascus</h1>
        <p className="app-page__caption">A/B tests that run in your own Cloudflare account.</p>
      </header>
      <EmptyState
        icon="sites"
        title="Add your first site"
        description="Sites are added through your Worker's API for now. The self-hosting guide has the curl command; reload this page once it's done."
      />
    </div>
  );
}
