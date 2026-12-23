import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { EXPERIMENT_TABS, type ExperimentTab, TAB_LABELS } from './tabs';

interface ExperimentTabsProps {
  /** The section showing, which may be the default and so not in the address. */
  readonly current: ExperimentTab;
}

/** A finished test's sections, as links, so each has an address of its own. */
export function ExperimentTabs({ current }: ExperimentTabsProps): ReactElement {
  return (
    <nav aria-label="Sections" className="experiment-tabs">
      {EXPERIMENT_TABS.map((tab) => (
        <Link
          key={tab}
          from="/sites/$siteId/experiments/$experimentId"
          to="."
          search={(previous) => ({ ...previous, tab })}
          className="experiment-tabs__tab"
          aria-current={tab === current ? 'page' : undefined}
        >
          {TAB_LABELS[tab]}
        </Link>
      ))}
    </nav>
  );
}
