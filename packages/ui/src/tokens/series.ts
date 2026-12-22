/** The series colors the design defines: control (A), then variants B and C. */
export const SERIES_COLORS = [
  'var(--dx-color-series-a)',
  'var(--dx-color-series-b)',
  'var(--dx-color-series-c)',
] as const;

/** For variants past C, which the design gives no color of their own. */
export const SERIES_FALLBACK_COLOR = 'var(--dx-color-series-other)';

/**
 * The CSS color for the series at `index`: 0 is control (A), 1 is variant B,
 * and so on. Positions without a designed color get the steel fallback.
 */
export function seriesColor(index: number): string {
  if (!Number.isInteger(index) || index < 0) {
    return SERIES_FALLBACK_COLOR;
  }
  return SERIES_COLORS[index] ?? SERIES_FALLBACK_COLOR;
}
