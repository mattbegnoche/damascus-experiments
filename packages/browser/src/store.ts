import { report } from './debug';

const STORAGE_KEY = 'dx';
/** Years of tests; the oldest entries fall off first. */
const MAX_EXPOSURES = 100;

/**
 * What this browser already sent for the current visitor: exposures as
 * `key:period`, and the once-only goals counted since its latest new exposure.
 * The server dedupes per test and period, so a once-only goal only needs
 * sending again after a new exposure, such as a new period after a split change.
 */
export interface Seen {
  readonly v: string;
  readonly x: readonly string[];
  readonly c: readonly string[];
}

/** Runs a storage call. Without storage, dedupe lasts for this page view only. */
function safely<T>(action: () => T): T | undefined {
  try {
    return action();
  } catch (error) {
    report('storage unavailable', error);
    return undefined;
  }
}

/** The record for this visitor; a different visitor ID starts a fresh one. */
export function loadSeen(vid: string): Seen {
  const saved = safely(
    () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Seen> | null,
  );
  return saved?.v === vid && Array.isArray(saved.x) && Array.isArray(saved.c)
    ? { v: vid, x: saved.x, c: saved.c }
    : { v: vid, x: [], c: [] };
}

export function saveSeen(seen: Seen): void {
  safely(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(seen)));
}

export function forgetSeen(): void {
  safely(() => localStorage.removeItem(STORAGE_KEY));
}

export function withExposure(seen: Seen, id: string): Seen {
  return { v: seen.v, x: [...seen.x, id].slice(-MAX_EXPOSURES), c: [] };
}

export function withConversion(seen: Seen, goal: string): Seen {
  return { ...seen, c: [...seen.c, goal] };
}
