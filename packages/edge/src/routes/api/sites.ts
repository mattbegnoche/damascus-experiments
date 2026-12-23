import type { ExperimentStatus } from '@damascus/core';
import { MAX_MANIFEST_GOALS } from '@damascus/core';
import {
  EXPERIMENT_STATUSES,
  experimentInputSchema,
  goalInputSchema,
  idSchema,
  siteInputSchema,
  siteUpdateSchema,
} from '@damascus/core/schema';
import { Hono } from 'hono';
import { listActivity } from '../../db/activity';
import { createExperiment, listExperiments } from '../../db/experiments';
import { listSiteFindings } from '../../db/findings';
import { listConversionCounts, windowStart } from '../../db/goal-days';
import { countGoals, createGoal, listGoals } from '../../db/goals';
import { createSite, deleteSite, listSites, updateSite } from '../../db/sites';
import { getWorkspace } from '../../db/workspaces';
import { success, successList } from '../../envelope';
import { ApiError, notFound } from '../../errors';
import { refreshSnapshot } from '../../manifest-store';
import { nowIso } from '../../time';
import type { AppEnv } from '../../types';
import { idParam, readJson } from '../../validate';
import { requireSite, resolveGoalKeys } from './lookups';
import { presentExperiment, presentExperiments } from './present';

const DEFAULT_ACTIVITY_LIMIT = 50;
const DEFAULT_COUNT_DAYS = 30;
const MAX_COUNT_DAYS = 90;

/** The window `?days=` asks for, or the default when it isn't a whole number from 1 to 90. */
function countWindow(value: string | undefined): number {
  const days = Number(value);
  return Number.isInteger(days) && days >= 1 && days <= MAX_COUNT_DAYS ? days : DEFAULT_COUNT_DAYS;
}

function statusFilter(value: string | undefined): ExperimentStatus | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!(EXPERIMENT_STATUSES as readonly string[]).includes(value)) {
    throw new ApiError(
      400,
      'invalid_input',
      `status must be one of ${EXPERIMENT_STATUSES.join(', ')}`,
    );
  }
  return value as ExperimentStatus;
}

export const siteRoutes = new Hono<AppEnv>()
  .post('/', async (c) => {
    const input = await readJson(c, siteInputSchema);
    if (!(await getWorkspace(c.env.DB, input.workspaceId))) {
      throw notFound('Workspace');
    }
    const site = await createSite(c.env.DB, input, nowIso());
    await refreshSnapshot(c.env, site.id);
    return success(c, site, 201);
  })
  .get('/', async (c) => {
    const workspace = c.req.query('workspace');
    if (workspace !== undefined && !idSchema('workspace').safeParse(workspace).success) {
      throw new ApiError(400, 'invalid_input', 'workspace must be a workspace ID');
    }
    return successList(c, await listSites(c.env.DB, workspace));
  })
  .get('/:siteId', async (c) => success(c, await requireSite(c)))
  .patch('/:siteId', async (c) => {
    const site = await requireSite(c);
    const updated = await updateSite(c.env.DB, site, await readJson(c, siteUpdateSchema), nowIso());
    await refreshSnapshot(c.env, site.id);
    return success(c, updated);
  })
  .delete('/:siteId', async (c) => {
    const id = idParam(c, 'siteId', 'site');
    if (!(await deleteSite(c.env.DB, id))) {
      throw notFound('Site');
    }
    await refreshSnapshot(c.env, id);
    return success(c, { id, deleted: true });
  })
  .post('/:siteId/goals', async (c) => {
    const site = await requireSite(c);
    const input = await readJson(c, goalInputSchema);
    if ((await countGoals(c.env.DB, site.id)) >= MAX_MANIFEST_GOALS) {
      throw new ApiError(
        409,
        'limit_reached',
        `A site can have ${MAX_MANIFEST_GOALS} goals. Delete goals you no longer use to add more.`,
      );
    }
    const goal = await createGoal(c.env.DB, site.id, input, nowIso());
    await refreshSnapshot(c.env, site.id);
    return success(c, goal, 201);
  })
  .get('/:siteId/goals', async (c) => {
    const site = await requireSite(c);
    return successList(c, await listGoals(c.env.DB, site.id));
  })
  .post('/:siteId/experiments', async (c) => {
    const site = await requireSite(c);
    const input = await readJson(c, experimentInputSchema);
    const goals = await resolveGoalKeys(c.env.DB, site.id, input.primaryGoal, input.secondaryGoals);
    const experiment = await createExperiment(
      c.env.DB,
      site.id,
      {
        input,
        primaryGoalId: goals.primaryGoalId ?? '',
        secondaryGoalIds: goals.secondaryGoalIds ?? [],
      },
      nowIso(),
    );
    return success(c, await presentExperiment(c.env.DB, experiment), 201);
  })
  .get('/:siteId/experiments', async (c) => {
    const site = await requireSite(c);
    const experiments = await listExperiments(
      c.env.DB,
      site.id,
      statusFilter(c.req.query('status')),
    );
    return successList(c, await presentExperiments(c.env.DB, site.id, experiments));
  })
  .get('/:siteId/conversion-counts', async (c) => {
    const site = await requireSite(c);
    const since = windowStart(nowIso(), countWindow(c.req.query('days')));
    return successList(c, await listConversionCounts(c.env.DB, site.id, since));
  })
  .get('/:siteId/findings', async (c) => {
    const site = await requireSite(c);
    return successList(c, await listSiteFindings(c.env.DB, site.id));
  })
  .get('/:siteId/activity', async (c) => {
    const site = await requireSite(c);
    const limit = Number.parseInt(c.req.query('limit') ?? '', 10);
    return successList(
      c,
      await listActivity(
        c.env.DB,
        site.id,
        Number.isFinite(limit) ? limit : DEFAULT_ACTIVITY_LIMIT,
      ),
    );
  });
