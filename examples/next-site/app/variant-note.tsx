'use client';

import { useVariant } from '@damascus/next/client';

/** A client component that reads the variant of the <Experiment> around it. */
export function VariantNote() {
  const variant = useVariant('homepage-hero');
  return <p data-testid="variant-note">useVariant says {variant ?? 'none'}</p>;
}
