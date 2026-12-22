import type { Assignments } from '@damascus/core/server';

/** What the Damascus middleware leaves in `Astro.locals.damascus` on pages rendered on demand. */
export interface DamascusLocals {
  /** The variant of each test on this page, keyed by experiment key. */
  readonly assignments: Assignments;
  /** The visitor ID, or null when the visitor can't be tracked. */
  readonly vid: string | null;
}

declare global {
  namespace App {
    interface Locals {
      damascus?: DamascusLocals;
    }
  }
}
