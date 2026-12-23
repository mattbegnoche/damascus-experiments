import { goalInputSchema } from '@damascus/core/schema';
import { Hono } from 'hono';
import { isGoalInUse } from '../../db/experiments';
import { deleteGoal, replaceGoal } from '../../db/goals';
import { success } from '../../envelope';
import { ApiError } from '../../errors';
import { refreshSnapshot } from '../../manifest-store';
import { nowIso } from '../../time';
import type { AppEnv } from '../../types';
import { readJson } from '../../validate';
import { requireGoal } from './lookups';

export const goalRoutes = new Hono<AppEnv>()
  .get('/:id', async (c) => success(c, await requireGoal(c)))
  .put('/:id', async (c) => {
    const goal = await requireGoal(c);
    const updated = await replaceGoal(c.env.DB, goal, await readJson(c, goalInputSchema), nowIso());
    await refreshSnapshot(c.env, goal.siteId);
    return success(c, updated);
  })
  .delete('/:id', async (c) => {
    const goal = await requireGoal(c);
    if (await isGoalInUse(c.env.DB, goal.siteId, goal.id)) {
      throw new ApiError(
        409,
        'in_use',
        'An experiment measures this goal; change that experiment first',
      );
    }
    await deleteGoal(c.env.DB, goal, nowIso());
    await refreshSnapshot(c.env, goal.siteId);
    return success(c, { id: goal.id, deleted: true });
  });
