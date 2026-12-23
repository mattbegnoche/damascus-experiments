import type { HTMLAttributes, ReactElement, ReactNode } from 'react';
import { cx } from '../internal/cx';

/** `regular` pads the content; `none` lets a table or list run to the card's edges. */
export type CardPadding = 'regular' | 'none';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /** A `section` needs a name, such as `aria-labelledby` pointing at its heading. */
  as?: 'div' | 'section' | 'article';
  /** Defaults to `regular`. */
  padding?: CardPadding;
  children: ReactNode;
}

/** A solid surface with a hairline border. Text goes on cards, not on the steel pattern. */
export function Card({
  as: Element = 'div',
  padding = 'regular',
  className,
  children,
  ...rest
}: CardProps): ReactElement {
  return (
    <Element {...rest} className={cx('dx-card', className)} data-padding={padding}>
      {children}
    </Element>
  );
}
