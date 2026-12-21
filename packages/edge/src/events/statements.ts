import type { Intent } from './plan';

export interface Visit {
  readonly vid: string;
  readonly device: string | null;
  readonly now: string;
}

/**
 * SQL for one stored event. Both statements re-check in D1 that the test is
 * still running in that period, since the snapshot can be a minute old, and a
 * conversion only lands when the visitor has an exposure.
 */
export function intentStatement(db: D1Database, intent: Intent, visit: Visit): D1PreparedStatement {
  if (intent.kind === 'exposure') {
    return db
      .prepare(
        `INSERT INTO exposures (experiment_id, period, vid, variant, device, exposed_at)
         SELECT id, period, ?, ?, ?, ? FROM experiments WHERE id = ? AND status = 'running' AND period = ?
         ON CONFLICT (experiment_id, period, vid) DO NOTHING`,
      )
      .bind(visit.vid, intent.variant, visit.device, visit.now, intent.experimentId, intent.period);
  }
  const onConflict = intent.isRepeatable
    ? 'DO UPDATE SET count = count + 1, value = value + excluded.value, last_at = excluded.last_at'
    : 'DO NOTHING';
  return db
    .prepare(
      `INSERT INTO conversions (experiment_id, period, vid, goal_id, variant, count, value, first_at, last_at)
       SELECT x.experiment_id, x.period, x.vid, ?, x.variant, 1, ?, ?, ?
       FROM exposures x JOIN experiments e ON e.id = x.experiment_id
       WHERE x.experiment_id = ? AND x.period = ? AND x.vid = ? AND e.status = 'running' AND e.period = x.period
       ON CONFLICT (experiment_id, period, vid, goal_id) ${onConflict}`,
    )
    .bind(
      intent.goalId,
      intent.value,
      visit.now,
      visit.now,
      intent.experimentId,
      intent.period,
      visit.vid,
    );
}
