import { analyze, MAX_MANIFEST_EXPERIMENTS } from '@damascus/core';
import {
  declareWinnerSchema,
  experimentUpdateSchema,
  findingInputSchema,
} from '@damascus/core/schema';
import { Hono } from 'hono';
import { countServedExperiments, deleteDraft, saveExperiment } from '../../db/experiments';
import { getFinding, saveFinding } from '../../db/findings';
import { listGoals } from '../../db/goals';
import type { PeriodCounts } from '../../db/results';
import { periodCounts } from '../../db/results';
import type { Experiment, Goal } from '../../db/rows';
import { success } from '../../envelope';
import { ApiError, notFound } from '../../errors';
import type { Action } from '../../experiments/lifecycle';
import { ACTIONS, planEdit, transition } from '../../experiments/lifecycle';
import { refreshSnapshot } from '../../manifest-store';
import { nowIso } from '../../time';
import type { AppEnv } from '../../types';
import { readJson } from '../../validate';
import { requireExperiment, resolveGoalKeys } from './lookups';
import { presentExperiment } from './present';

const ACTIVITY_FOR: Readonly<Record<Action, string>> = {
  launch: 'experiment.launched',
  pause: 'experiment.paused',
  resume: 'experiment.resumed',
  winner: 'experiment.winner_declared',
  archive: 'experiment.archived',
};

function isAction(value: string): value is Action {
  return (ACTIONS as readonly string[]).includes(value);
}

/** SDKs reject a manifest with more tests than this, so a launch past it would turn every test off. */
async function requireRoomToServe(db: D1Database, siteId: string): Promise<void> {
  if ((await countServedExperiments(db, siteId)) >= MAX_MANIFEST_EXPERIMENTS) {
    throw new ApiError(
      409,
      'limit_reached',
      `A site can serve ${MAX_MANIFEST_EXPERIMENTS} tests at once, counting paused tests and finished tests whose winner is still shown. Archive finished tests to launch this one.`,
    );
  }
}

function goalResults(
  experiment: Experiment,
  goal: Goal,
  counts: PeriodCounts,
  startedAt: string,
  now: string,
) {
  const conversions = counts.conversions[goal.id] ?? {};
  return {
    key: goal.key,
    name: goal.name,
    isPrimary: goal.id === experiment.primaryGoalId,
    analysis: analyze({
      variants: experiment.variants.map((variant) => ({
        key: variant.key,
        weight: variant.weight,
        visitors: counts.visitors[variant.key] ?? 0,
        conversions: conversions[variant.key]?.visitors ?? 0,
      })),
      startedAt,
      now,
    }),
    totals: Object.fromEntries(
      experiment.variants.map((variant) => [
        variant.key,
        {
          events: conversions[variant.key]?.events ?? 0,
          value: conversions[variant.key]?.value ?? 0,
        },
      ]),
    ),
  };
}

export const experimentRoutes = new Hono<AppEnv>()
  .get('/:id', async (c) =>
    success(c, await presentExperiment(c.env.DB, await requireExperiment(c))),
  )
  .patch('/:id', async (c) => {
    const experiment = await requireExperiment(c);
    const { primaryGoal, secondaryGoals, ...update } = await readJson(c, experimentUpdateSchema);
    const goals = await resolveGoalKeys(c.env.DB, experiment.siteId, primaryGoal, secondaryGoals);
    const now = nowIso();
    const plan = planEdit(experiment, { ...update, ...goals }, now);
    const saved = await saveExperiment(
      c.env.DB,
      experiment,
      plan.changes,
      {
        action: plan.startsNewPeriod ? 'experiment.new_period' : 'experiment.updated',
        detail: {
          fields: Object.keys({ ...update, ...goals }),
          period: plan.changes.period ?? experiment.period,
        },
      },
      now,
    );
    await refreshSnapshot(c.env, experiment.siteId);
    return success(c, await presentExperiment(c.env.DB, saved));
  })
  .delete('/:id', async (c) => {
    const experiment = await requireExperiment(c);
    if (experiment.status !== 'draft') {
      throw new ApiError(
        409,
        'invalid_status',
        'Only drafts can be deleted; archive a launched experiment instead',
      );
    }
    if (!(await deleteDraft(c.env.DB, experiment, nowIso()))) {
      throw new ApiError(
        409,
        'conflict',
        'This experiment changed while you were deleting it. Load it again and retry.',
      );
    }
    return success(c, { id: experiment.id, deleted: true });
  })
  .get('/:id/results', async (c) => {
    const experiment = await requireExperiment(c);
    if (!experiment.periodStartedAt) {
      throw new ApiError(409, 'not_launched', 'Launch the experiment to start collecting results');
    }
    const [counts, goals] = await Promise.all([
      periodCounts(c.env.DB, experiment.id, experiment.period),
      listGoals(c.env.DB, experiment.siteId),
    ]);
    const byId = new Map(goals.map((goal) => [goal.id, goal]));
    const now = experiment.endedAt ?? nowIso();
    const startedAt = experiment.periodStartedAt;
    const measured = [experiment.primaryGoalId, ...experiment.secondaryGoalIds].flatMap(
      (id) => byId.get(id) ?? [],
    );
    return success(c, {
      experiment: {
        id: experiment.id,
        key: experiment.key,
        name: experiment.name,
        status: experiment.status,
        period: experiment.period,
        periodStartedAt: startedAt,
        winner: experiment.winner,
      },
      goals: measured.map((goal) => goalResults(experiment, goal, counts, startedAt, now)),
    });
  })
  .get('/:id/finding', async (c) => {
    const experiment = await requireExperiment(c);
    return success(c, await getFinding(c.env.DB, experiment.id));
  })
  .put('/:id/finding', async (c) => {
    const experiment = await requireExperiment(c);
    const input = await readJson(c, findingInputSchema);
    return success(c, await saveFinding(c.env.DB, experiment, input, nowIso()));
  })
  .post('/:id/:action', async (c) => {
    const action = c.req.param('action');
    if (!isAction(action)) {
      throw notFound('Action');
    }
    const experiment = await requireExperiment(c);
    const winner =
      action === 'winner' ? (await readJson(c, declareWinnerSchema)).variant : undefined;
    const now = nowIso();
    const changes = transition(experiment, action, now, winner);
    if (action === 'launch') {
      await requireRoomToServe(c.env.DB, experiment.siteId);
    }
    const saved = await saveExperiment(
      c.env.DB,
      experiment,
      changes,
      { action: ACTIVITY_FOR[action], ...(winner ? { detail: { winner } } : {}) },
      now,
    );
    await refreshSnapshot(c.env, experiment.siteId);
    return success(c, await presentExperiment(c.env.DB, saved));
  });
