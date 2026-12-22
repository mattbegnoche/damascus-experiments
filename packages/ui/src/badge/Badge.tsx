import type { HTMLAttributes, ReactElement, ReactNode } from 'react';
import { cx } from '../internal/cx';

/**
 * - `positive`: running, passed, paid. Wins are green.
 * - `neutral`: drafts, no difference, plain tags.
 * - `steel`: shipped winners and platform tags.
 * - `accent`: recommended, new, likely cause. Red is the brand, not a verdict.
 * - `warning`: needs attention, such as paused.
 */
export type BadgeTone = 'positive' | 'neutral' | 'steel' | 'accent' | 'warning';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Defaults to `neutral`. */
  tone?: BadgeTone;
  /** Status pills have a dot before the text; tags don't. */
  hasDot?: boolean;
  children: ReactNode;
}

/** A capsule for a status or a tag. */
export function Badge({
  tone = 'neutral',
  hasDot = false,
  className,
  children,
  ...rest
}: BadgeProps): ReactElement {
  return (
    <span
      {...rest}
      className={cx('dx-badge', className)}
      data-tone={tone}
      data-dot={hasDot ? 'true' : undefined}
    >
      {hasDot && <span className="dx-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}
