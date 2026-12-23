import { EmptyState, SearchField } from '@damascus/ui';
import { Icon } from '@damascus/ui/icons';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';
import { conversionCountsQuery, experimentsQuery, goalsQuery, sitesQuery } from '../api/queries';
import type { Goal } from '../api/schemas';
import { platformLabel } from '../platforms';
import { GoalEditor } from './GoalEditor';
import { GoalList } from './GoalList';
import { usageCount } from './goal-form';
import './conversions.css';

const route = getRouteApi('/app/sites/$siteId/conversions');

/** What the address says in place of a goal's ID while one is being added. */
const NEW_GOAL = 'new';
const BUTTON_ICON_SIZE = 15;

function NewConversionLink({ siteId }: { readonly siteId: string }): ReactElement {
  return (
    <Link
      to="/sites/$siteId/conversions"
      params={{ siteId }}
      search={{ goal: NEW_GOAL }}
      className="dx-button app-link-button"
      data-variant="primary"
    >
      <Icon name="plus" size={BUTTON_ICON_SIZE} />
      New Conversion
    </Link>
  );
}

/** The goal the address picks, else the first one. None while a new goal is being added. */
function pickGoal(goals: readonly Goal[], picked: string | undefined): Goal | undefined {
  if (picked === NEW_GOAL) {
    return undefined;
  }
  return goals.find((goal) => goal.id === picked) ?? goals[0];
}

/** A site's conversions, listed beside the editor for the one picked, as the canvas draws them. */
export function ConversionsPage(): ReactElement {
  const { siteId } = route.useParams();
  const { goal: picked } = route.useSearch();
  const { data: sites } = useSuspenseQuery(sitesQuery);
  const { data: goals } = useSuspenseQuery(goalsQuery(siteId));
  const { data: experiments } = useSuspenseQuery(experimentsQuery(siteId));
  const counts = useQuery(conversionCountsQuery(siteId));
  const [search, setSearch] = useState('');
  const site = sites.find((candidate) => candidate.id === siteId);
  const selected = pickGoal(goals, picked);
  const isCreating = picked === NEW_GOAL;

  return (
    <div className="app-page">
      <header className="app-page__header">
        <div className="app-page__heading">
          <h1 className="app-page__title">Conversions</h1>
          {site && (
            <p className="app-page__caption">
              {`${site.name} · ${site.domain} on ${platformLabel(site.platform)} · last 30 days`}
            </p>
          )}
        </div>
        {goals.length > 0 && (
          <div className="app-page__tools">
            <SearchField
              aria-label="Search conversions"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <NewConversionLink siteId={siteId} />
          </div>
        )}
      </header>
      {selected === undefined && !isCreating ? (
        <EmptyState
          icon="goals"
          title="No conversions yet"
          description="A conversion is what a test counts, such as a click on a button or a visit to a thank-you page. Add one, then pick it as a test's goal."
          actions={<NewConversionLink siteId={siteId} />}
        />
      ) : (
        <div className="conversions" data-layout={goals.length > 0 ? 'split' : 'single'}>
          {goals.length > 0 && (
            <GoalList
              siteId={siteId}
              goals={goals}
              selectedId={selected?.id}
              search={search}
              usage={(goal) => usageCount(goal, experiments)}
              counts={counts.data}
              hasCountsFailed={counts.isError}
            />
          )}
          <GoalEditor
            key={selected?.id ?? NEW_GOAL}
            siteId={siteId}
            platform={site?.platform ?? 'other'}
            goal={selected}
            usage={selected ? usageCount(selected, experiments) : 0}
          />
        </div>
      )}
    </div>
  );
}
