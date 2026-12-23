export interface ActivityEntry {
  readonly siteId: string | null;
  /** The ID of what changed. */
  readonly subject: string;
  readonly action: string;
  readonly detail?: Readonly<Record<string, unknown>>;
}

export interface Activity {
  readonly id: number;
  readonly siteId: string | null;
  readonly subject: string;
  readonly action: string;
  readonly detail: Readonly<Record<string, unknown>> | null;
  readonly createdAt: string;
}

interface ActivityRow {
  readonly id: number;
  readonly site_id: string | null;
  readonly subject: string;
  readonly action: string;
  readonly detail: string | null;
  readonly created_at: string;
}

const MAX_ACTIVITY = 200;

export interface ActivityOptions {
  /** Record the entry only if the statement just before it in the batch changed a row. */
  readonly onlyIfChanged?: boolean;
}

/** A statement to batch with the change it records, so both land or neither does. */
export function activityStatement(
  db: D1Database,
  entry: ActivityEntry,
  now: string,
  options: ActivityOptions = {},
): D1PreparedStatement {
  const sql = options.onlyIfChanged
    ? 'INSERT INTO activity (site_id, subject, action, detail, created_at) SELECT ?, ?, ?, ?, ? WHERE changes() > 0'
    : 'INSERT INTO activity (site_id, subject, action, detail, created_at) VALUES (?, ?, ?, ?, ?)';
  return db
    .prepare(sql)
    .bind(
      entry.siteId,
      entry.subject,
      entry.action,
      entry.detail ? JSON.stringify(entry.detail) : null,
      now,
    );
}

export async function listActivity(
  db: D1Database,
  siteId: string,
  limit: number,
): Promise<Activity[]> {
  const { results } = await db
    .prepare('SELECT * FROM activity WHERE site_id = ? ORDER BY id DESC LIMIT ?')
    .bind(siteId, Math.min(Math.max(1, limit), MAX_ACTIVITY))
    .all<ActivityRow>();
  return results.map((row) => ({
    id: row.id,
    siteId: row.site_id,
    subject: row.subject,
    action: row.action,
    detail: row.detail ? (JSON.parse(row.detail) as Record<string, unknown>) : null,
    createdAt: row.created_at,
  }));
}
