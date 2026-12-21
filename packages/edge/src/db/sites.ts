import type { SiteInput, SiteUpdate } from '@damascus/core';
import { newId } from '@damascus/core';
import { activityStatement } from './activity';
import type { Site, SiteRow } from './rows';
import { toSite } from './rows';

const MAX_LIST = 500;

export async function createSite(db: D1Database, input: SiteInput, now: string): Promise<Site> {
  const id = newId('site');
  const [inserted] = await db.batch<SiteRow>([
    db
      .prepare(
        `INSERT INTO sites (id, workspace_id, name, domain, platform, settings, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
      )
      .bind(
        id,
        input.workspaceId,
        input.name,
        input.domain,
        input.platform,
        JSON.stringify(input.settings),
        now,
        now,
      ),
    activityStatement(db, { siteId: id, subject: id, action: 'site.created' }, now),
  ]);
  const row = inserted?.results[0];
  if (!row) {
    throw new Error('Inserting a site returned no row');
  }
  return toSite(row);
}

export async function listSites(db: D1Database, workspaceId?: string): Promise<Site[]> {
  const statement = workspaceId
    ? db
        .prepare('SELECT * FROM sites WHERE workspace_id = ? ORDER BY created_at LIMIT ?')
        .bind(workspaceId, MAX_LIST)
    : db.prepare('SELECT * FROM sites ORDER BY created_at LIMIT ?').bind(MAX_LIST);
  const { results } = await statement.all<SiteRow>();
  return results.map(toSite);
}

export async function getSite(db: D1Database, id: string): Promise<Site | null> {
  const row = await db.prepare('SELECT * FROM sites WHERE id = ?').bind(id).first<SiteRow>();
  return row ? toSite(row) : null;
}

export async function updateSite(
  db: D1Database,
  site: Site,
  update: SiteUpdate,
  now: string,
): Promise<Site> {
  const settings = { ...site.settings, ...update.settings };
  const [updated] = await db.batch<SiteRow>([
    db
      .prepare(
        'UPDATE sites SET name = ?, domain = ?, settings = ?, updated_at = ? WHERE id = ? RETURNING *',
      )
      .bind(
        update.name ?? site.name,
        update.domain ?? site.domain,
        JSON.stringify(settings),
        now,
        site.id,
      ),
    activityStatement(
      db,
      { siteId: site.id, subject: site.id, action: 'site.updated', detail: update },
      now,
    ),
  ]);
  const row = updated?.results[0];
  if (!row) {
    throw new Error('Updating a site returned no row');
  }
  return toSite(row);
}

/** Deletes a site and, through foreign keys, its goals, experiments and results. */
export async function deleteSite(db: D1Database, id: string): Promise<boolean> {
  const result = await db.prepare('DELETE FROM sites WHERE id = ?').bind(id).run();
  return result.meta.changes > 0;
}
