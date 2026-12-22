import type { ReactElement, ReactNode } from 'react';
import { cx } from '../internal/cx';
import { Card, type CardProps } from './Card';

export interface StatCardProps extends Omit<CardProps, 'children' | 'padding'> {
  /** What is counted, such as "Visitors Bucketed". */
  label: ReactNode;
  /** The number, formatted. Numbers come first. */
  value: ReactNode;
  /** A short note under the number, such as "across 6 pages on acme.com". */
  caption?: ReactNode;
}

/** One headline number on a card, as a term and its description. */
export function StatCard({
  label,
  value,
  caption,
  className,
  ...rest
}: StatCardProps): ReactElement {
  return (
    <Card {...rest} className={cx('dx-stat-card', className)}>
      <dl className="dx-stat">
        <dt className="dx-stat__label">{label}</dt>
        <dd className="dx-stat__value">{value}</dd>
        {caption !== undefined && <dd className="dx-stat__caption">{caption}</dd>}
      </dl>
    </Card>
  );
}
