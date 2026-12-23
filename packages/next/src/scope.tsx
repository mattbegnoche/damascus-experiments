'use client';

import { countExposures } from '@damascus/browser';
import type { ReactNode } from 'react';
import { createContext, useContext, useEffect, useMemo } from 'react';

const VariantsContext = createContext<ReadonlyMap<string, string>>(new Map());

export interface ExperimentScopeProps {
  readonly id: string;
  readonly variant: string;
  readonly children?: ReactNode;
}

/**
 * Rendered by <Experiment> inside its marker. Tells the client components
 * below which variant is showing, and counts the exposure once the marker is
 * on the page, including an <Experiment> that streams in after a navigation.
 */
export function ExperimentScope({ id, variant, children }: ExperimentScopeProps): ReactNode {
  const parent = useContext(VariantsContext);
  const variants = useMemo(() => new Map([...parent, [id, variant]]), [parent, id, variant]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: count again when another variant shows
  useEffect(() => {
    countExposures();
  }, [id, variant]);
  return <VariantsContext value={variants}>{children}</VariantsContext>;
}

/**
 * The variant of test `id` showing here: "a", "b" and so on. Null outside an
 * <Experiment id={id}>, or when the visitor isn't in the test on this page.
 */
export function useVariant(id: string): string | null {
  return useContext(VariantsContext).get(id) ?? null;
}
