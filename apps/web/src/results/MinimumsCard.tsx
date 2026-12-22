import { MIN_CONVERSIONS, MIN_DAYS, STOP_CHANCE } from '@damascus/core';
import { Card, Meter } from '@damascus/ui';
import { type ReactElement, useId } from 'react';
import type { Analysis } from '../api/schemas';
import { formatChance, formatCount, formatWholePercent } from '../format';
import { hasVisitors, isMultiVariant } from './verdict-copy';

const PERCENT = 100;

interface Minimum {
  readonly key: string;
  readonly label: string;
  readonly value: number;
  readonly max: number;
  /** Such as "147 of 300", shown and read out. */
  readonly progress: string;
  readonly isMet: boolean;
}

function MinimumRow({ minimum }: { readonly minimum: Minimum }): ReactElement {
  const labelId = useId();
  return (
    <div className="minimum">
      <span id={labelId} className="minimum__label">
        {minimum.label}
      </span>
      <Meter
        aria-labelledby={labelId}
        value={minimum.value}
        max={minimum.max}
        valueText={minimum.progress}
        tone={minimum.isMet ? 'positive' : 'neutral'}
      />
      <span className="minimum__progress">{minimum.progress}</span>
    </div>
  );
}

function minimumsOf(analysis: Analysis): Minimum[] {
  const { verdict } = analysis;
  const chance = hasVisitors(analysis) ? verdict.chance : null;
  return [
    {
      // The leader's chance, which may be control's: the one the condition checks.
      key: 'chance',
      label: "Leader's Chance",
      value: (chance ?? 0) * PERCENT,
      max: STOP_CHANCE * PERCENT,
      progress: `${formatChance(chance)} of ${formatWholePercent(STOP_CHANCE)}`,
      isMet: verdict.conditions.chance,
    },
    {
      // Whole days since the period started, so day 14 of a test shows 13.
      key: 'days',
      label: 'Full Days Running',
      value: verdict.days,
      max: MIN_DAYS,
      progress: `${verdict.days} of ${MIN_DAYS}`,
      isMet: verdict.conditions.days,
    },
    {
      key: 'conversions',
      label: 'Conversions per Variant',
      value: verdict.minConversions,
      max: MIN_CONVERSIONS,
      progress: `${formatCount(verdict.minConversions)} of ${formatCount(MIN_CONVERSIONS)}`,
      isMet: verdict.conditions.conversions,
    },
  ];
}

/** How close a running test is to the three conditions for calling a winner. */
export function MinimumsCard({ analysis }: { readonly analysis: Analysis }): ReactElement {
  const titleId = useId();
  const minimums = minimumsOf(analysis);
  const metCount = minimums.filter((minimum) => minimum.isMet).length;
  const measure = isMultiVariant(analysis) ? 'chance to be best' : 'chance of being better';
  return (
    <Card as="section" aria-labelledby={titleId}>
      <div className="app-card__header">
        <h2 id={titleId} className="app-card__title">
          Minimums
        </h2>
        <span className="app-card__meta">{`${metCount} of ${minimums.length} conditions met`}</span>
      </div>
      <div className="minimums">
        {minimums.map((minimum) => (
          <MinimumRow key={minimum.key} minimum={minimum} />
        ))}
      </div>
      <p className="app-card__note">
        {`Calling a winner takes a ${formatWholePercent(STOP_CHANCE)} ${measure}, at least ${MIN_DAYS} full days and ${MIN_CONVERSIONS} conversions per variant. Early leads flip often, so it waits for all three.`}
      </p>
    </Card>
  );
}
