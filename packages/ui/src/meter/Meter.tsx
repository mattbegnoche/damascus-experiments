import type { HTMLAttributes, ReactElement } from 'react';
import { cx } from '../internal/cx';

/** `accent` for progress and likely winners, `neutral` for not yet, `positive` for a target met. */
export type MeterTone = 'accent' | 'neutral' | 'positive';

const DEFAULT_MIN = 0;
const DEFAULT_MAX = 100;
const FULL_PERCENT = 100;

interface MeterOwnProps extends Omit<HTMLAttributes<HTMLDivElement>, 'role' | 'children'> {
  value: number;
  /** Defaults to 0. */
  min?: number;
  /** Defaults to 100. */
  max?: number;
  /** Defaults to `accent`. */
  tone?: MeterTone;
  /** How a screen reader says the value, such as "98.7%". */
  valueText?: string;
}

/** A meter needs a name, from `aria-label` or visible text. */
export type MeterProps = MeterOwnProps & ({ 'aria-label': string } | { 'aria-labelledby': string });

/** The value held inside the range; a value that isn't a number counts as the minimum. */
function clampToRange(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

/** A thin bar showing a value within a known range, such as a chance or a quota. */
export function Meter({
  value,
  min = DEFAULT_MIN,
  max = DEFAULT_MAX,
  tone = 'accent',
  valueText,
  className,
  ...rest
}: MeterProps): ReactElement {
  const current = clampToRange(value, min, max);
  const span = max - min;
  const percent = span > 0 ? ((current - min) / span) * FULL_PERCENT : 0;
  return (
    // biome-ignore lint/a11y/useSemanticElements: <meter> needs different pseudo-elements in WebKit, Blink and Gecko to match the design; role="meter" is the ARIA meter pattern.
    <div
      {...rest}
      role="meter"
      aria-valuenow={current}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={valueText}
      className={cx('dx-meter', className)}
      data-tone={tone}
    >
      <div className="dx-meter__fill" style={{ width: `${percent}%` }} />
    </div>
  );
}
