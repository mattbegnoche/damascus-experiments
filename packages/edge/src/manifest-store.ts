import { idSchema } from '@damascus/core/schema';
import type { SiteSnapshot } from './snapshot';
import { buildSnapshot, SNAPSHOT_VERSION } from './snapshot';

/** Per-isolate memory; KV's own edge cache sits behind it. */
const MEMORY_TTL_MS = 30_000;
const KV_CACHE_TTL_SECONDS = 60;
const MAX_MEMORY_ENTRIES = 1_000;
const memory = new Map<string, { readonly snapshot: SiteSnapshot | null; readonly at: number }>();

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
 * Worker query D1 on every request.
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
    remember(siteId, stored, now);
    return stored;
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

/** For tests: forget everything held in memory. */
export function clearSnapshotMemory(): void {
  memory.clear();
}
