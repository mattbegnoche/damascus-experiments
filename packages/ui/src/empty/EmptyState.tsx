import { type HTMLAttributes, type ReactElement, type ReactNode, useId } from 'react';
import { Card } from '../card/Card';
import type { IconName } from '../icons/glyphs';
import { Icon } from '../icons/Icon';
import { cx } from '../internal/cx';

/** `stacked` is an option card with a red icon tile; `inline` is a callout row with the action at the end. */
export type EmptyStateLayout = 'stacked' | 'inline';

const TILE_ICON_SIZES: Readonly<Record<EmptyStateLayout, number>> = {
  stacked: 22,
  inline: 18,
};

export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> {
  icon: IconName;
  /** What to do next, such as "Add a goal first". */
  title: ReactNode;
  /** One or two sentences on why, in sentence case. */
  description?: ReactNode;
  /** Buttons or links that start the next step. */
  actions?: ReactNode;
  /** Defaults to `stacked`. */
  layout?: EmptyStateLayout;
  /** The title's heading level, to fit the page outline. Defaults to 2. */
  headingLevel?: 2 | 3 | 4;
}

/** A card that says what is missing and how to start, from the first-run screens. */
export function EmptyState({
  icon,
  title,
  description,
  actions,
  layout = 'stacked',
  headingLevel = 2,
  className,
  ...rest
}: EmptyStateProps): ReactElement {
  const titleId = useId();
  const Heading = `h${headingLevel}` as const;
  return (
    <Card
      {...rest}
      as="section"
      padding="none"
      aria-labelledby={titleId}
      className={cx('dx-empty', className)}
      data-layout={layout}
    >
      <span className="dx-empty__tile">
        <Icon name={icon} size={TILE_ICON_SIZES[layout]} />
      </span>
      <div className="dx-empty__text">
        <Heading id={titleId} className="dx-empty__title">
          {title}
        </Heading>
        {description !== undefined && <p className="dx-empty__description">{description}</p>}
      </div>
      {actions !== undefined && <div className="dx-empty__actions">{actions}</div>}
    </Card>
  );
}
