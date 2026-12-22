import type { GoalInput } from '@damascus/core';
import { newId } from '@damascus/core';
import { activityStatement } from './activity';
import type { Goal, GoalRow } from './rows';
import { toGoal } from './rows';

const MAX_LIST = 500;

function goalValues(input: GoalInput): [string, string, string, string, string, number | null] {
  return [
    input.key,
    input.name,
    input.type,
    JSON.stringify(input.settings),
    input.count,
    input.value ?? null,
  ];
}

export async function createGoal(
  db: D1Database,
  siteId: string,
  input: GoalInput,
  now: string,
): Promise<Goal> {
  const id = newId('goal');
  const [inserted] = await db.batch<GoalRow>([
    db
      .prepare(
        `INSERT INTO goals (id, site_id, key, name, type, settings, count, value, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
      )
      .bind(id, siteId, ...goalValues(input), now, now),
    activityStatement(
      db,
      { siteId, subject: id, action: 'goal.created', detail: { key: input.key } },
      now,
    ),
  ]);
  const row = inserted?.results[0];
  if (!row) {
    throw new Error('Inserting a goal returned no row');
  }
  return toGoal(row);
}

export async function listGoals(db: D1Database, siteId: string): Promise<Goal[]> {
  const { results } = await db
    .prepare('SELECT * FROM goals WHERE site_id = ? ORDER BY created_at LIMIT ?')
    .bind(siteId, MAX_LIST)
    .all<GoalRow>();
  return results.map(toGoal);
}

export async function countGoals(db: D1Database, siteId: string): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM goals WHERE site_id = ?')
    .bind(siteId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function getGoal(db: D1Database, id: string): Promise<Goal | null> {
  const row = await db.prepare('SELECT * FROM goals WHERE id = ?').bind(id).first<GoalRow>();
  return row ? toGoal(row) : null;
}

export async function replaceGoal(
  db: D1Database,
  goal: Goal,
  input: GoalInput,
  now: string,
): Promise<Goal> {
  const [updated] = await db.batch<GoalRow>([
    db
      .prepare(
        `UPDATE goals SET key = ?, name = ?, type = ?, settings = ?, count = ?, value = ?, updated_at = ?
         WHERE id = ? RETURNING *`,
      )
      .bind(...goalValues(input), now, goal.id),
    activityStatement(
      db,
      { siteId: goal.siteId, subject: goal.id, action: 'goal.updated', detail: { key: input.key } },
      now,
    ),
  ]);
  const row = updated?.results[0];
  if (!row) {
    throw new Error('Updating a goal returned no row');
  }
  return toGoal(row);
}

export async function deleteGoal(db: D1Database, goal: Goal, now: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM goals WHERE id = ?').bind(goal.id),
    activityStatement(
      db,
      { siteId: goal.siteId, subject: goal.id, action: 'goal.deleted', detail: { key: goal.key } },
      now,
    ),
  ]);
}
