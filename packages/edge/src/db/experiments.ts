import type { ExperimentInput, ExperimentStatus } from '@damascus/core';
import { MAX_MANIFEST_EXPERIMENTS, newId } from '@damascus/core';
import { ApiError } from '../errors';
import type { ActivityEntry } from './activity';
import { activityStatement } from './activity';
import type { Experiment, ExperimentRow } from './rows';
import { toExperiment } from './rows';

const MAX_LIST = 500;
/** The tests a manifest serves, as core's buildManifest decides: running, paused, and finished with a winner. */
const SERVED = "(status IN ('running', 'paused') OR (status = 'completed' AND winner IS NOT NULL))";

/** Stored fields an edit or a status change may set. */
export interface ExperimentChanges {
  readonly name?: string;
  readonly hypothesis?: string | null;
  readonly status?: ExperimentStatus;
  readonly page?: Experiment['page'];
  readonly audience?: Experiment['audience'];
  readonly traffic?: number;
  readonly variants?: Experiment['variants'];
  readonly primaryGoalId?: string;
  readonly secondaryGoalIds?: readonly string[];
  readonly winner?: string | null;
  readonly period?: number;
  readonly periodStartedAt?: string | null;
  readonly startedAt?: string | null;
  readonly endedAt?: string | null;
}

const COLUMNS: Readonly<Record<keyof ExperimentChanges, string>> = {
  name: 'name',
  hypothesis: 'hypothesis',
  status: 'status',
  page: 'page',
  audience: 'audience',
  traffic: 'traffic',
  variants: 'variants',
  primaryGoalId: 'primary_goal_id',
  secondaryGoalIds: 'secondary_goal_ids',
  winner: 'winner',
  period: 'period',
  periodStartedAt: 'period_started_at',
  startedAt: 'started_at',
  endedAt: 'ended_at',
};

const JSON_FIELDS: ReadonlySet<keyof ExperimentChanges> = new Set([
  'page',
  'variants',
  'secondaryGoalIds',
]);

function columnValue(field: keyof ExperimentChanges, value: unknown): string | number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (JSON_FIELDS.has(field) || field === 'audience') {
    return JSON.stringify(value);
  }
  return value as string | number;
}

export interface NewExperiment {
  readonly input: ExperimentInput;
  readonly primaryGoalId: string;
  readonly secondaryGoalIds: readonly string[];
}

export async function createExperiment(
  db: D1Database,
  siteId: string,
  { input, primaryGoalId, secondaryGoalIds }: NewExperiment,
  now: string,
): Promise<Experiment> {
  const id = newId('experiment');
  const [inserted] = await db.batch<ExperimentRow>([
    db
      .prepare(
        `INSERT INTO experiments (id, site_id, key, name, hypothesis, type, status, page, audience, traffic,
           variants, primary_goal_id, secondary_goal_ids, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
      )
      .bind(
        id,
        siteId,
        input.key,
        input.name,
        input.hypothesis ?? null,
        input.type,
        JSON.stringify(input.page),
        input.audience ? JSON.stringify(input.audience) : null,
        input.traffic,
        JSON.stringify(input.variants),
        primaryGoalId,
        JSON.stringify(secondaryGoalIds),
        now,
        now,
      ),
    activityStatement(
      db,
      { siteId, subject: id, action: 'experiment.created', detail: { key: input.key } },
      now,
    ),
  ]);
  const row = inserted?.results[0];
  if (!row) {
    throw new Error('Inserting an experiment returned no row');
  }
  return toExperiment(row);
}

export async function listExperiments(
  db: D1Database,
  siteId: string,
  status?: ExperimentStatus,
): Promise<Experiment[]> {
  const statement = status
    ? db
        .prepare(
          'SELECT * FROM experiments WHERE site_id = ? AND status = ? ORDER BY created_at LIMIT ?',
        )
        .bind(siteId, status, MAX_LIST)
    : db
        .prepare('SELECT * FROM experiments WHERE site_id = ? ORDER BY created_at LIMIT ?')
        .bind(siteId, MAX_LIST);
  const { results } = await statement.all<ExperimentRow>();
  return results.map(toExperiment);
}

/** The tests the site's manifest serves, oldest first. Archived tests never crowd new ones out. */
export async function listServedExperiments(db: D1Database, siteId: string): Promise<Experiment[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM experiments WHERE site_id = ? AND ${SERVED} ORDER BY created_at LIMIT ?`,
    )
    .bind(siteId, MAX_MANIFEST_EXPERIMENTS)
    .all<ExperimentRow>();
  return results.map(toExperiment);
}

export async function countServedExperiments(db: D1Database, siteId: string): Promise<number> {
  const row = await db
    .prepare(`SELECT COUNT(*) AS n FROM experiments WHERE site_id = ? AND ${SERVED}`)
    .bind(siteId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function getExperiment(db: D1Database, id: string): Promise<Experiment | null> {
  const row = await db
    .prepare('SELECT * FROM experiments WHERE id = ?')
    .bind(id)
    .first<ExperimentRow>();
  return row ? toExperiment(row) : null;
}

/**
 * Applies changes and records them in the activity log, in one batch. The
 * update lands only if the experiment hasn't changed since it was read, so two
 * edits at once can't both start period 4, or undo each other's status.
 */
export async function saveExperiment(
  db: D1Database,
  experiment: Experiment,
  changes: ExperimentChanges,
  activity: Omit<ActivityEntry, 'siteId' | 'subject'>,
  now: string,
): Promise<Experiment> {
  const fields = (Object.keys(changes) as Array<keyof ExperimentChanges>).filter(
    (field) => field in COLUMNS,
  );
  const assignments = [...fields.map((field) => `${COLUMNS[field]} = ?`), 'updated_at = ?'].join(
    ', ',
  );
  const values = fields.map((field) => columnValue(field, changes[field]));
  const [updated] = await db.batch<ExperimentRow>([
    db
      .prepare(`UPDATE experiments SET ${assignments} WHERE id = ? AND updated_at = ? RETURNING *`)
      .bind(...values, now, experiment.id, experiment.updatedAt),
    activityStatement(db, { ...activity, siteId: experiment.siteId, subject: experiment.id }, now, {
      onlyIfChanged: true,
    }),
  ]);
  const row = updated?.results[0];
  if (!row) {
    throw new ApiError(
      409,
      'conflict',
      'This experiment changed while you were updating it. Load it again and retry.',
    );
  }
  return toExperiment(row);
}

/** Deletes a draft. False when it's no longer a draft, for example launched in the meantime. */
export async function deleteDraft(
  db: D1Database,
  experiment: Experiment,
  now: string,
): Promise<boolean> {
  const [deleted] = await db.batch([
    db.prepare("DELETE FROM experiments WHERE id = ? AND status = 'draft'").bind(experiment.id),
    activityStatement(
      db,
      {
        siteId: experiment.siteId,
        subject: experiment.id,
        action: 'experiment.deleted',
        detail: { key: experiment.key },
      },
      now,
      { onlyIfChanged: true },
    ),
  ]);
  return (deleted?.meta.changes ?? 0) > 0;
}

/** Whether any experiment on the site measures this goal. */
export async function isGoalInUse(
  db: D1Database,
  siteId: string,
  goalId: string,
): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT 1 AS used FROM experiments
       WHERE site_id = ? AND (primary_goal_id = ? OR EXISTS (SELECT 1 FROM json_each(secondary_goal_ids) WHERE value = ?))
       LIMIT 1`,
    )
    .bind(siteId, goalId, goalId)
    .first<{ used: number }>();
  return row !== null;
}
