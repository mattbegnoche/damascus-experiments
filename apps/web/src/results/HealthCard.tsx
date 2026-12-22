import { Card } from '@damascus/ui';
import type { IconName } from '@damascus/ui/icons';
import { Icon } from '@damascus/ui/icons';
import { type ReactElement, useId } from 'react';
import type { Analysis } from '../api/schemas';
import { formatDate, formatShare } from '../format';

type CheckState = 'ok' | 'warning' | 'idle';

interface Check {
  readonly key: string;
  readonly state: CheckState;
  readonly text: string;
}

const CHECK_ICONS: Readonly<Record<CheckState, IconName>> = {
  ok: 'checkcircle',
  warning: 'warning',
  idle: 'clock',
};

function sampleRatioCheck(analysis: Analysis): Check {
  if (analysis.variants.every((variant) => variant.visitors === 0)) {
    return { key: 'srm', state: 'idle', text: 'Sample ratio: no visitors yet' };
  }
  const shares = analysis.srm.shares.map(formatShare).join(' / ');
  return analysis.srm.mismatch
    ? {
        key: 'srm',
        state: 'warning',
        text: `Sample ratio mismatch (${shares}): visitors aren't splitting as planned, so these results may be off. Check that every variant renders and counts.`,
      }
    : { key: 'srm', state: 'ok', text: `Sample ratio OK (${shares})` };
}

interface HealthCardProps {
  readonly analysis: Analysis;
  /** When the current results period started: launch, or the last change to the split or goal. */
  readonly periodStartedAt: string;
}

/** Whether the numbers can be trusted: the split matches the plan, and since when they count. */
export function HealthCard({ analysis, periodStartedAt }: HealthCardProps): ReactElement {
  const titleId = useId();
  const checks: Check[] = [
    sampleRatioCheck(analysis),
    {
      key: 'period',
      state: 'idle',
      text: `Counting since ${formatDate(periodStartedAt)}, when this period started`,
    },
  ];
  return (
    <Card as="section" aria-labelledby={titleId}>
      <h2 id={titleId} className="app-card__title">
        Health
      </h2>
      <ul className="health">
        {checks.map((check) => (
          <li key={check.key} className="health__item" data-state={check.state}>
            <Icon name={CHECK_ICONS[check.state]} />
            <span>{check.text}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
