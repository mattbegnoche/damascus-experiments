import type { FindingInput } from '@damascus/core';
import { activityStatement } from './activity';
import type { Experiment } from './rows';

const MAX_LIST = 500;

/** The words people wrote about a test; `updatedAt` is null until someone saves some. */
export interface Finding {
  readonly experimentId: string;
  readonly headline: string;
  readonly learned: readonly string[];
  readonly next: readonly string[];
  readonly tags: readonly string[];
  readonly updatedAt: string | null;
}

interface FindingRow {
  readonly experiment_id: string;
  readonly headline: string;
  readonly learned: string;
  readonly next: string;
  readonly tags: string;
  readonly updated_at: string;
}

function strings(json: string): string[] {
  const value: unknown = JSON.parse(json);
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
}

function toFinding(row: FindingRow): Finding {
  return {
    experimentId: row.experiment_id,
    headline: row.headline,
    learned: strings(row.learned),
    next: strings(row.next),
    tags: strings(row.tags),
    updatedAt: row.updated_at,
  };
}

/** What a test without a write-up shows. */
export function emptyFinding(experimentId: string): Finding {
  return { experimentId, headline: '', learned: [], next: [], tags: [], updatedAt: null };
}

export async function getFinding(db: D1Database, experimentId: string): Promise<Finding> {
  const row = await db
    .prepare('SELECT * FROM findings WHERE experiment_id = ?')
    .bind(experimentId)
    .first<FindingRow>();
  return row ? toFinding(row) : emptyFinding(experimentId);
}

/** Every write-up on a site's tests, most recently saved first. */
export async function listSiteFindings(db: D1Database, siteId: string): Promise<Finding[]> {
  const { results } = await db
    .prepare(
      `SELECT findings.* FROM findings
       JOIN experiments ON experiments.id = findings.experiment_id
       WHERE experiments.site_id = ?
       ORDER BY findings.updated_at DESC LIMIT ?`,
    )
    .bind(siteId, MAX_LIST)
    .all<FindingRow>();
  return results.map(toFinding);
}

/** Replaces the test's write-up and notes it in the activity. */
export async function saveFinding(
  db: D1Database,
  experiment: Experiment,
  input: FindingInput,
  now: string,
): Promise<Finding> {
  const [saved] = await db.batch<FindingRow>([
    db
      .prepare(
        `INSERT INTO findings (experiment_id, headline, learned, next, tags, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (experiment_id) DO UPDATE SET
           headline = excluded.headline, learned = excluded.learned, next = excluded.next,
           tags = excluded.tags, updated_at = excluded.updated_at
         RETURNING *`,
      )
      .bind(
        experiment.id,
        input.headline,
        JSON.stringify(input.learned),
        JSON.stringify(input.next),
        JSON.stringify(input.tags),
        now,
      ),
    activityStatement(
      db,
      { siteId: experiment.siteId, subject: experiment.id, action: 'finding.updated' },
      now,
    ),
  ]);
  const row = saved?.results[0];
  if (!row) {
    throw new Error('Saving a finding returned no row');
  }
  return toFinding(row);
}
