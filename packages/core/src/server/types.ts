/** One test's outcome for one request. */
export interface Assignment {
  readonly variant: string;
  readonly period: number;
  /** Whether the browser should report an exposure for this view. */
  readonly counted: boolean;
  /** Shown because of `?dx_force=`; never counted. */
  readonly forced: boolean;
}

/** Assignments keyed by experiment key, for the tests on the requested page. */
export type Assignments = Readonly<Record<string, Assignment>>;
