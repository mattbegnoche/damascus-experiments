import { Card, SplitBar } from '@damascus/ui';
import { type ReactElement, useId } from 'react';
import type { Variant } from '../api/schemas';
import type { VariantLabel } from '../results/variant-labels';

interface TrafficSplitCardProps {
  readonly variants: readonly Variant[];
  readonly labels: readonly VariantLabel[];
}

/** How a test's traffic is split between control and the variants. */
export function TrafficSplitCard({ variants, labels }: TrafficSplitCardProps): ReactElement {
  const titleId = useId();
  return (
    <Card as="section" aria-labelledby={titleId}>
      <h2 id={titleId} className="app-card__title">
        Traffic Split
      </h2>
      <SplitBar
        segments={variants.map((variant, index) => ({
          key: variant.key,
          label: labels[index]?.title ?? variant.name,
          share: variant.weight,
        }))}
      />
      <p className="app-card__note">Each visitor keeps the same variant on every visit.</p>
    </Card>
  );
}
