import { Card } from '@damascus/ui';
import { Icon } from '@damascus/ui/icons';
import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import type { ConversionCount, Goal } from '../api/schemas';
import { formatCount } from '../format';
import { GOAL_TYPE_ICONS, GOAL_TYPE_LABELS, usedInLabel } from './goal-form';

const TILE_ICON_SIZE = 16;
const UNKNOWN_COUNT = '—';

interface GoalListProps {
  readonly siteId: string;
  readonly goals: readonly Goal[];
  readonly selectedId: string | undefined;
  /** What the toolbar's search box holds. */
  readonly search: string;
  readonly usage: (goal: Goal) => number;
  /** Undefined until they load, or when they fail to. */
  readonly counts: readonly ConversionCount[] | undefined;
  readonly hasCountsFailed: boolean;
}

function matchesSearch(goal: Goal, query: string): boolean {
  return goal.name.toLowerCase().includes(query) || goal.key.includes(query);
}

/** The site's conversions by name, type, the tests using them and their last 30 days. */
export function GoalList({
  siteId,
  goals,
  selectedId,
  search,
  usage,
  counts,
  hasCountsFailed,
}: GoalListProps): ReactElement {
  const query = search.trim().toLowerCase();
  const shown = query === '' ? goals : goals.filter((goal) => matchesSearch(goal, query));
  const countById = new Map(counts?.map((count) => [count.goalId, count.conversions]));

  function countOf(goal: Goal): string {
    return counts === undefined ? UNKNOWN_COUNT : formatCount(countById.get(goal.id) ?? 0);
  }

  return (
    <Card padding="none" className="goal-list">
      <div className="goal-list__header" aria-hidden="true">
        <span>Conversion</span>
        <span>Last 30 days</span>
      </div>
      {shown.length === 0 ? (
        <p className="goal-list__empty">{`No conversions match “${search.trim()}”.`}</p>
      ) : (
        <ul className="goal-list__items" aria-label="Conversions">
          {shown.map((goal) => (
            <li key={goal.id}>
              <Link
                to="/sites/$siteId/conversions"
                params={{ siteId }}
                search={{ goal: goal.id }}
                className="goal-row"
                aria-current={goal.id === selectedId ? 'page' : undefined}
              >
                <span className="goal-tile" aria-hidden="true">
                  <Icon name={GOAL_TYPE_ICONS[goal.type]} size={TILE_ICON_SIZE} />
                </span>
                <span className="goal-row__text">
                  <span className="goal-row__name">{goal.name}</span>
                  <span className="goal-row__detail">
                    {`${GOAL_TYPE_LABELS[goal.type]} · ${usedInLabel(usage(goal))}`}
                  </span>
                </span>
                <span className="goal-row__count">
                  {countOf(goal)}
                  <span className="dx-visually-hidden"> in the last 30 days</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="goal-list__note">
        {hasCountsFailed
          ? "Couldn't load the last 30 days."
          : 'Browsers count a conversion while a running test measures it.'}
      </p>
    </Card>
  );
}
