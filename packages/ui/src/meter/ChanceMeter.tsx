import { LIKELY_CHANCE } from '@damascus/core';
import type { HTMLAttributes, ReactElement } from 'react';
import { cx } from '../internal/cx';
import { Meter } from './Meter';

const PERCENT_SCALE = 100;
const DECIMALS = 1;
const TENTHS = 10 ** DECIMALS;
const DEFAULT_NAME = 'Chance to beat control';

export interface ChanceMeterProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The chance to beat control, from 0 to 1, as @damascus/core computes it. */
  chance: number;
  /** The bar turns red at or above this chance. Defaults to core's LIKELY_CHANCE (95%). */
  threshold?: number;
  /** Defaults to "Chance to beat control". */
  'aria-label'?: string;
}

/** The chance held between 0 and 1; a value that isn't a number counts as 0. */
function clampChance(chance: number): number {
  return Number.isFinite(chance) ? Math.min(Math.max(chance, 0), 1) : 0;
}

/**
 * The inline "chance to beat control" bar from the experiments table, with
 * the percent beside it. `className` goes on the row; the bar is the meter.
 */
export function ChanceMeter({
  chance,
  threshold = LIKELY_CHANCE,
  'aria-label': name = DEFAULT_NAME,
  className,
  ...rest
}: ChanceMeterProps): ReactElement {
  const clamped = clampChance(chance);
  const percent = Math.round(clamped * PERCENT_SCALE * TENTHS) / TENTHS;
  const label = `${percent.toFixed(DECIMALS)}%`;
  return (
    <div {...rest} className={cx('dx-chance', className)}>
      <Meter
        aria-label={name}
        value={percent}
        valueText={label}
        tone={clamped >= threshold ? 'accent' : 'neutral'}
      />
      <span className="dx-chance__value" aria-hidden="true">
        {label}
      </span>
    </div>
  );
}
