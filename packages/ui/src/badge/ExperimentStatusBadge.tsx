import type { ExperimentStatus } from '@damascus/core';
import type { ReactElement } from 'react';
import { Badge, type BadgeProps, type BadgeTone } from './Badge';

/** How a completed experiment ended, as the screens show it. */
export type ExperimentOutcome = 'winner-shipped' | 'kept-control' | 'no-difference';

export type ExperimentBadgeStatus = ExperimentStatus | ExperimentOutcome;

interface StatusBadge {
  readonly label: string;
  readonly tone: BadgeTone;
}

const STATUS_BADGES: Readonly<Record<ExperimentBadgeStatus, StatusBadge>> = {
  draft: { label: 'Draft', tone: 'neutral' },
  running: { label: 'Running', tone: 'positive' },
  paused: { label: 'Paused', tone: 'warning' },
  completed: { label: 'Completed', tone: 'steel' },
  archived: { label: 'Archived', tone: 'neutral' },
  'winner-shipped': { label: 'Winner shipped', tone: 'steel' },
  'kept-control': { label: 'Kept control', tone: 'neutral' },
  'no-difference': { label: 'No difference', tone: 'neutral' },
};

const DETAIL_SEPARATOR = ' · ';

export interface ExperimentStatusBadgeProps
  extends Omit<BadgeProps, 'tone' | 'hasDot' | 'children'> {
  status: ExperimentBadgeStatus;
  /** Shown after the label, such as "Day 14" in "Running · Day 14". */
  detail?: string;
}

/** The status pill for an experiment, with the label and tone the screens use. */
export function ExperimentStatusBadge({
  status,
  detail,
  ...rest
}: ExperimentStatusBadgeProps): ReactElement {
  const { label, tone } = STATUS_BADGES[status];
  return (
    <Badge {...rest} tone={tone} hasDot>
      {detail ? `${label}${DETAIL_SEPARATOR}${detail}` : label}
    </Badge>
  );
}
