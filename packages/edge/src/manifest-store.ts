import { idSchema } from '@damascus/core/schema';
import type { SiteSnapshot } from './snapshot';
import { buildSnapshot, SNAPSHOT_VERSION } from './snapshot';

/** Per-isolate memory; KV's own edge cache sits behind it. */
const MEMORY_TTL_MS = 30_000;
const KV_CACHE_TTL_SECONDS = 60;
const MAX_MEMORY_ENTRIES = 1_000;
/** How often one isolate may go to D1 for a site whose events its cache can't place. */
const RELOAD_INTERVAL_MS = 10_000;
const memory = new Map<string, { readonly snapshot: SiteSnapshot | null; readonly at: number }>();
const reloadedAt = new Map<string, number>();

function kvKey(siteId: string): string {
  return `snapshot:${siteId}`;
}

function remember(siteId: string, snapshot: SiteSnapshot | null, at: number): void {
  if (memory.size >= MAX_MEMORY_ENTRIES) {
    memory.clear();
  }
  memory.set(siteId, { snapshot, at });
}

function isCurrent(value: unknown): value is SiteSnapshot {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as SiteSnapshot).version === SNAPSHOT_VERSION
  );
}

export function isSiteId(value: string): boolean {
  return idSchema('site').safeParse(value).success;
}

/**
 * A site's snapshot: from memory (30 s), then KV, then rebuilt from D1. A site
 * that doesn't exist is remembered as missing too, so bad keys can't make the
 * Worker query D1 on every request. When memory expires, it is kept over a KV
 * copy that is older, as the copy cached in front of KV can be.
 */
export async function getSnapshot(
  env: Env,
  siteId: string,
  now: number = Date.now(),
): Promise<SiteSnapshot | null> {
  const hit = memory.get(siteId);
  if (hit && now - hit.at < MEMORY_TTL_MS) {
    return hit.snapshot;
  }
  const stored = await env.CONFIG.get<unknown>(kvKey(siteId), {
    type: 'json',
    cacheTtl: KV_CACHE_TTL_SECONDS,
  });
  if (isCurrent(stored)) {
    const kept =
      hit?.snapshot && hit.snapshot.manifest.rev > stored.manifest.rev ? hit.snapshot : stored;
    remember(siteId, kept, now);
    return kept;
  }
  const built = await buildSnapshot(env.DB, siteId);
  if (built) {
    await env.CONFIG.put(kvKey(siteId), JSON.stringify(built));
  }
  remember(siteId, built, now);
  return built;
}

/** Rebuilds a site's snapshot after a change, or removes it when the site is gone. */
export async function refreshSnapshot(env: Env, siteId: string): Promise<SiteSnapshot | null> {
  const built = await buildSnapshot(env.DB, siteId);
  if (built) {
    await env.CONFIG.put(kvKey(siteId), JSON.stringify(built));
  } else {
    await env.CONFIG.delete(kvKey(siteId));
  }
  remember(siteId, built, Date.now());
  return built;
}

/**
 * Rebuilds a site's snapshot from D1 for events the cached one can't place,
 * such as a test launched or moved to a new period moments ago through another
 * isolate. Each isolate does this at most once every 10 seconds per site, so
 * forged events can't each cost a D1 query. Only memory is updated: KV already
 * holds the change, and it's the copies cached in front of KV that lag. Null
 * when a reload isn't due yet, or the site is gone.
 */
export async function reloadSnapshot(
  env: Env,
  siteId: string,
  now: number = Date.now(),
): Promise<SiteSnapshot | null> {
  const last = reloadedAt.get(siteId);
  if (last !== undefined && now - last < RELOAD_INTERVAL_MS) {
    return null;
  }
  if (reloadedAt.size >= MAX_MEMORY_ENTRIES) {
    reloadedAt.clear();
  }
  reloadedAt.set(siteId, now);
  const built = await buildSnapshot(env.DB, siteId, now);
  remember(siteId, built, now);
  return built;
}

/** For tests: forget everything held in memory. */
export function clearSnapshotMemory(): void {
  memory.clear();
  reloadedAt.clear();
}
