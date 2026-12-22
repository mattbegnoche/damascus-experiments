export type ClassValue = string | false | null | undefined;

/** Joins the class names that are set, so components can merge their own with a caller's. */
export function cx(...values: readonly ClassValue[]): string {
  return values
    .filter((value): value is string => typeof value === 'string' && value !== '')
    .join(' ');
}
