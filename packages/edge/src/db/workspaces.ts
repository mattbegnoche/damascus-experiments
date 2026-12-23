import type { WorkspaceInput } from '@damascus/core';
import { newId } from '@damascus/core';
import { activityStatement } from './activity';
import type { Workspace, WorkspaceRow } from './rows';
import { toWorkspace } from './rows';

const MAX_LIST = 500;

export async function createWorkspace(
  db: D1Database,
  input: WorkspaceInput,
  now: string,
): Promise<Workspace> {
  const id = newId('workspace');
  const [inserted] = await db.batch<WorkspaceRow>([
    db
      .prepare(
        'INSERT INTO workspaces (id, name, created_at, updated_at) VALUES (?, ?, ?, ?) RETURNING *',
      )
      .bind(id, input.name, now, now),
    activityStatement(db, { siteId: null, subject: id, action: 'workspace.created' }, now),
  ]);
  const row = inserted?.results[0];
  if (!row) {
    throw new Error('Inserting a workspace returned no row');
  }
  return toWorkspace(row);
}

export async function listWorkspaces(db: D1Database): Promise<Workspace[]> {
  const { results } = await db
    .prepare('SELECT * FROM workspaces ORDER BY created_at LIMIT ?')
    .bind(MAX_LIST)
    .all<WorkspaceRow>();
  return results.map(toWorkspace);
}

export async function getWorkspace(db: D1Database, id: string): Promise<Workspace | null> {
  const row = await db
    .prepare('SELECT * FROM workspaces WHERE id = ?')
    .bind(id)
    .first<WorkspaceRow>();
  return row ? toWorkspace(row) : null;
}

export async function renameWorkspace(
  db: D1Database,
  id: string,
  input: WorkspaceInput,
  now: string,
): Promise<Workspace | null> {
  const [updated] = await db.batch<WorkspaceRow>([
    db
      .prepare('UPDATE workspaces SET name = ?, updated_at = ? WHERE id = ? RETURNING *')
      .bind(input.name, now, id),
    activityStatement(
      db,
      { siteId: null, subject: id, action: 'workspace.renamed', detail: input },
      now,
    ),
  ]);
  const row = updated?.results[0];
  return row ? toWorkspace(row) : null;
}

/** Deletes a workspace and, through foreign keys, its sites and everything in them. */
export async function deleteWorkspace(db: D1Database, id: string): Promise<boolean> {
  const result = await db.prepare('DELETE FROM workspaces WHERE id = ?').bind(id).run();
  return result.meta.changes > 0;
}

export async function siteIdsInWorkspace(db: D1Database, workspaceId: string): Promise<string[]> {
  const { results } = await db
    .prepare('SELECT id FROM sites WHERE workspace_id = ?')
    .bind(workspaceId)
    .all<{ id: string }>();
  return results.map((row) => row.id);
}
