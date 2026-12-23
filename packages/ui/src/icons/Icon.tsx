import type { ReactElement, SVGProps } from 'react';
import { cx } from '../internal/cx';
import { GLYPHS, type IconName } from './glyphs';

/** List and sidebar size. The board uses 13 in menus, 15 in buttons and 18 to 24 in tiles. */
export const DEFAULT_ICON_SIZE = 16;

const VIEW_BOX = '0 0 16 16';
const STROKE_WIDTH = 1.4;

export interface IconProps
  extends Omit<SVGProps<SVGSVGElement>, 'name' | 'children' | 'width' | 'height' | 'viewBox'> {
  /** The drawing, by its name on the Brand icons board. */
  name: IconName;
  /** Width and height in px. */
  size?: number;
  /**
   * What the icon means, for screen readers. Leave it out when text next to
   * the icon already says it; the icon is then hidden from assistive technology.
   */
  label?: string;
}

/** An icon from the Damascus set. It takes the current text color. */
export function Icon({
  name,
  size = DEFAULT_ICON_SIZE,
  label,
  className,
  ...rest
}: IconProps): ReactElement {
  const hasLabel = label !== undefined && label !== '';
  return (
    <svg
      {...rest}
      className={cx('dx-icon', className)}
      width={size}
      height={size}
      viewBox={VIEW_BOX}
      fill="none"
      stroke="currentColor"
      strokeWidth={STROKE_WIDTH}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={hasLabel ? 'img' : undefined}
      aria-label={hasLabel ? label : undefined}
      aria-hidden={hasLabel ? undefined : true}
    >
      {GLYPHS[name]}
    </svg>
  );
}
