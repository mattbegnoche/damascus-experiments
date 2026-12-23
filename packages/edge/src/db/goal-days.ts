/** Conversions per goal over a window of days, for the Conversions page. */
export interface ConversionCount {
  readonly goalId: string;
  readonly conversions: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The UTC day of an ISO timestamp, as goal_days stores it. */
export function utcDay(iso: string): string {
  return iso.slice(0, 10);
}

/** The first day of a window of `days` days that ends today, today included. */
export function windowStart(now: string, days: number): string {
  return utcDay(new Date(Date.parse(now) - (days - 1) * DAY_MS).toISOString());
}

/** One upsert per goal: a batch adds its conversions to the day's count. */
export function goalDayStatements(
  db: D1Database,
  tallies: ReadonlyMap<string, number>,
  day: string,
): D1PreparedStatement[] {
  const statement = db.prepare(
    `INSERT INTO goal_days (goal_id, day, conversions) VALUES (?, ?, ?)
     ON CONFLICT (goal_id, day) DO UPDATE SET conversions = conversions + excluded.conversions`,
  );
  return [...tallies].map(([goalId, conversions]) => statement.bind(goalId, day, conversions));
}

export async function listConversionCounts(
  db: D1Database,
  siteId: string,
  since: string,
): Promise<ConversionCount[]> {
  const { results } = await db
    .prepare(
      `SELECT d.goal_id AS goalId, SUM(d.conversions) AS conversions
       FROM goal_days d JOIN goals g ON g.id = d.goal_id
       WHERE g.site_id = ? AND d.day >= ?
       GROUP BY d.goal_id
       ORDER BY d.goal_id`,
    )
    .bind(siteId, since)
    .all<ConversionCount>();
  return results;
}
