import { Card, EmptyState, SegmentedControl, VerdictBanner } from '@damascus/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { resultsQuery } from '../api/queries';
import type { Experiment, GoalResult, Results } from '../api/schemas';
import { primaryGoal } from './goals';
import { HealthCard } from './HealthCard';
import { MinimumsCard } from './MinimumsCard';
import { VariantsTable } from './VariantsTable';
import type { VariantLabel } from './variant-labels';
import { titlesByKey } from './variant-labels';
import { describeVerdict, isLive, verdictStats } from './verdict-copy';

const route = getRouteApi('/app/sites/$siteId/experiments/$experimentId');

/** The goal the address names, else the primary goal, else the first. */
function chooseGoal(results: Results, goalKey: string | undefined): GoalResult | undefined {
  return results.goals.find((goal) => goal.key === goalKey) ?? primaryGoal(results);
}

interface ExperimentResultsProps {
  readonly experiment: Experiment;
  readonly labels: readonly VariantLabel[];
}

/** A launched test's verdict and numbers, for one goal at a time. */
export function ExperimentResults({ experiment, labels }: ExperimentResultsProps): ReactElement {
  const { data: results } = useSuspenseQuery(resultsQuery(experiment.id));
  const { goal: goalKey } = route.useSearch();
  const navigate = route.useNavigate();
  const goal = chooseGoal(results, goalKey);
  if (!goal) {
    return (
      <EmptyState
        icon="goals"
        title="No goal to measure"
        description="This test's goals were deleted. Give it a goal through your Worker's API to measure it again."
      />
    );
  }

  const copy = describeVerdict({
    analysis: goal.analysis,
    titles: titlesByKey(labels),
    declaredWinner: experiment.winner,
    status: experiment.status,
  });
  return (
    <>
      {results.goals.length > 1 && (
        <SegmentedControl
          aria-label="Goal"
          className="results-goals"
          options={results.goals.map((option) => ({ value: option.key, label: option.name }))}
          value={goal.key}
          onValueChange={(key) =>
            void navigate({ search: (previous) => ({ ...previous, goal: key }), replace: true })
          }
        />
      )}
      <VerdictBanner
        title={copy.title}
        message={copy.message}
        tone={copy.tone}
        stats={verdictStats(goal.analysis, experiment.status)}
      />
      {isLive(experiment.status) && <MinimumsCard analysis={goal.analysis} />}
      <Card padding="none">
        <VariantsTable analysis={goal.analysis} labels={labels} />
      </Card>
      <HealthCard analysis={goal.analysis} periodStartedAt={results.experiment.periodStartedAt} />
    </>
  );
}
