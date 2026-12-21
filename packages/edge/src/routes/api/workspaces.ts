import { workspaceInputSchema } from '@damascus/core/schema';
import { Hono } from 'hono';
import {
  createWorkspace,
  deleteWorkspace,
  getWorkspace,
  listWorkspaces,
  renameWorkspace,
  siteIdsInWorkspace,
} from '../../db/workspaces';
import { success, successList } from '../../envelope';
import { notFound } from '../../errors';
import { refreshSnapshot } from '../../manifest-store';
import { nowIso } from '../../time';
import type { AppEnv } from '../../types';
import { idParam, readJson } from '../../validate';

export const workspaceRoutes = new Hono<AppEnv>()
  .post('/', async (c) => {
    const input = await readJson(c, workspaceInputSchema);
    return success(c, await createWorkspace(c.env.DB, input, nowIso()), 201);
  })
  .get('/', async (c) => successList(c, await listWorkspaces(c.env.DB)))
  .get('/:id', async (c) => {
    const workspace = await getWorkspace(c.env.DB, idParam(c, 'id', 'workspace'));
    if (!workspace) {
      throw notFound('Workspace');
    }
    return success(c, workspace);
  })
  .patch('/:id', async (c) => {
    const id = idParam(c, 'id', 'workspace');
    const workspace = await renameWorkspace(
      c.env.DB,
      id,
      await readJson(c, workspaceInputSchema),
      nowIso(),
    );
    if (!workspace) {
      throw notFound('Workspace');
    }
    return success(c, workspace);
  })
  .delete('/:id', async (c) => {
    const id = idParam(c, 'id', 'workspace');
    const siteIds = await siteIdsInWorkspace(c.env.DB, id);
    if (!(await deleteWorkspace(c.env.DB, id))) {
      throw notFound('Workspace');
    }
    await Promise.all(siteIds.map((siteId) => refreshSnapshot(c.env, siteId)));
    return success(c, { id, deleted: true });
  });
