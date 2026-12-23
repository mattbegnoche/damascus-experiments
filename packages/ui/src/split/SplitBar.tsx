import type { HTMLAttributes, ReactElement } from 'react';
import { cx } from '../internal/cx';
import { seriesColor } from '../tokens/series';

export interface SplitSegment {
  readonly key: string;
  /** Such as "Control" or "Variant B". */
  readonly label: string;
  /** The variant's traffic weight. Shares are shown as percents of their total. */
  readonly share: number;
  /** Any CSS color. Defaults to the series color for the segment's position. */
  readonly color?: string;
}

export interface SplitBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Control first, then the variants in order. */
  segments: readonly SplitSegment[];
  /** The legend under the bar. Without it the bar becomes a named image. Defaults to on. */
  hasLegend?: boolean;
  /** Starts the bar's name when the legend is hidden. Defaults to "Traffic split". */
  'aria-label'?: string;
}

interface PlacedSegment {
  readonly key: string;
  readonly label: string;
  readonly share: number;
  readonly percent: number;
  readonly color: string;
}

const PERCENT_SCALE = 100;
const DEFAULT_NAME = 'Traffic split';

/** Drops shares that are negative or not numbers, then works out each percent of the total. */
function placeSegments(segments: readonly SplitSegment[]): readonly PlacedSegment[] {
  const usable = segments
    .map((segment, index) => ({ segment, color: segment.color ?? seriesColor(index) }))
    .filter(({ segment }) => Number.isFinite(segment.share) && segment.share >= 0);
  const total = usable.reduce((sum, { segment }) => sum + segment.share, 0);
  return usable.map(({ segment, color }) => ({
    key: segment.key,
    label: segment.label,
    share: segment.share,
    percent: total > 0 ? Math.round((segment.share / total) * PERCENT_SCALE) : 0,
    color,
  }));
}

function segmentText(segment: PlacedSegment): string {
  return `${segment.label} ${segment.percent}%`;
}

/** How traffic is split between control and the variants, as a bar with a legend. */
export function SplitBar({
  segments,
  hasLegend = true,
  'aria-label': name = DEFAULT_NAME,
  className,
  ...rest
}: SplitBarProps): ReactElement {
  const placed = placeSegments(segments);
  const bars = placed
    .filter((segment) => segment.share > 0)
    .map((segment) => (
      <div
        key={segment.key}
        className="dx-split__segment"
        style={{ flexGrow: segment.share, backgroundColor: segment.color }}
      />
    ));
  if (!hasLegend) {
    return (
      <div {...rest} className={cx('dx-split', className)}>
        <div
          className="dx-split__bar"
          role="img"
          aria-label={`${name}: ${placed.map(segmentText).join(', ')}`}
        >
          {bars}
        </div>
      </div>
    );
  }
  return (
    <div {...rest} className={cx('dx-split', className)}>
      <div className="dx-split__bar" aria-hidden="true">
        {bars}
      </div>
      <div className="dx-split__legend">
        {placed.map((segment) => (
          <span key={segment.key}>{segmentText(segment)}</span>
        ))}
      </div>
    </div>
  );
}
