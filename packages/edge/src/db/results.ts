export interface PeriodCounts {
  /** Variant key → visitors exposed. */
  readonly visitors: Readonly<Record<string, number>>;
  /** Goal ID → variant key → converted visitors, conversion events and total value. */
  readonly conversions: Readonly<
    Record<
      string,
      Readonly<
        Record<
          string,
          { readonly visitors: number; readonly events: number; readonly value: number }
        >
      >
    >
  >;
}

interface VisitorRow {
  readonly variant: string;
  readonly visitors: number;
}

interface ConversionRow {
  readonly goal_id: string;
  readonly variant: string;
  readonly visitors: number;
  readonly events: number;
  readonly value: number;
}

/** Visitors and conversions per variant for one results period, straight from the exposure rows. */
export async function periodCounts(
  db: D1Database,
  experimentId: string,
  period: number,
): Promise<PeriodCounts> {
  const [visitors, conversions] = await db.batch<VisitorRow | ConversionRow>([
    db
      .prepare(
        'SELECT variant, COUNT(*) AS visitors FROM exposures WHERE experiment_id = ? AND period = ? GROUP BY variant',
      )
      .bind(experimentId, period),
    db
      .prepare(
        `SELECT goal_id, variant, COUNT(*) AS visitors, SUM(count) AS events, SUM(value) AS value
         FROM conversions WHERE experiment_id = ? AND period = ? GROUP BY goal_id, variant`,
      )
      .bind(experimentId, period),
  ]);
  const visitorRows = (visitors?.results ?? []) as VisitorRow[];
  const conversionRows = (conversions?.results ?? []) as ConversionRow[];
  const byGoal = new Map<
    string,
    Record<string, { visitors: number; events: number; value: number }>
  >();
  for (const row of conversionRows) {
    byGoal.set(row.goal_id, {
      ...byGoal.get(row.goal_id),
      [row.variant]: { visitors: row.visitors, events: row.events, value: row.value },
    });
  }
  return {
    visitors: Object.fromEntries(visitorRows.map((row) => [row.variant, row.visitors])),
    conversions: Object.fromEntries(byGoal),
  };
}
