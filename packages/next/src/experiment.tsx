import { CONTROL_KEY, KEY_PATTERN, VARIANT_KEY_PATTERN } from '@damascus/core';
import type { Assignment, Assignments, Logger } from '@damascus/core/server';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { Children, isValidElement } from 'react';
import { devLogger } from './dev';
import { ExperimentScope } from './scope';
import { parseState, STATE_HEADER } from './state';

export interface VariantProps {
  /** The variant key: "a" is the control, then "b", "c" and so on. */
  readonly name: string;
  readonly children?: ReactNode;
}

/** One version of an <Experiment>'s content. Only the visitor's variant reaches the browser. */
export function Variant({ children }: VariantProps): ReactNode {
  return children;
}

export interface ExperimentProps {
  /** The experiment key, such as homepage-hero. */
  readonly id: string;
  /** <Variant> elements, or client components that call useVariant(id). */
  readonly children?: ReactNode;
}

export interface ExperimentInput extends ExperimentProps {
  /** The variants proxy.ts picked for this request; null when it didn't run. */
  readonly assignments: Assignments | null;
}

/** The <Variant> children by name. The first of a name wins. */
function variantsOf(
  children: ReactNode,
  tag: string,
  logger?: Logger,
): ReadonlyMap<string, ReactNode> {
  const variants = new Map<string, ReactNode>();
  for (const child of Children.toArray(children)) {
    if (!isValidElement<VariantProps>(child) || child.type !== Variant) {
      continue;
    }
    const { name } = child.props;
    if (!VARIANT_KEY_PATTERN.test(name)) {
      logger?.warn(
        `${tag}: <Variant name="${name}"> is not a variant key, so it never shows. Use "a", "b" and so on.`,
      );
    } else if (!variants.has(name)) {
      variants.set(name, child);
    }
  }
  return variants;
}

interface MarkerProps {
  readonly id: string;
  readonly variant: string;
  readonly assignment: Assignment;
  readonly isCounted: boolean;
  readonly children?: ReactNode;
}

/** The wrapper the browser runtime counts. `display: contents` keeps it out of the layout. */
function Marker({ id, variant, assignment, isCounted, children }: MarkerProps): ReactNode {
  return (
    <div
      data-dx-exp={id}
      data-dx-variant={variant}
      data-dx-period={assignment.period}
      data-dx-count={isCounted ? '' : undefined}
      data-dx-forced={assignment.forced ? '' : undefined}
      style={{ display: 'contents' }}
    >
      <ExperimentScope id={id} variant={variant}>
        {children}
      </ExperimentScope>
    </div>
  );
}

/**
 * What an <Experiment> renders: the visitor's variant inside the marker the
 * browser runtime counts. Control shows instead, unmarked, when the test isn't
 * running on this page or proxy.ts didn't run, and uncounted when the visitor's
 * variant has no <Variant> here. Children that aren't <Variant>s render as they
 * are, for client components that call useVariant(id).
 */
export function renderExperiment(input: ExperimentInput, logger?: Logger): ReactNode {
  const { id, children, assignments } = input;
  const tag = `<Experiment id="${id}">`;
  const variants = variantsOf(children, tag, logger);
  const isPlain = variants.size === 0;
  const control = isPlain ? children : (variants.get(CONTROL_KEY) ?? null);
  if (!isPlain && !variants.has(CONTROL_KEY)) {
    logger?.warn(`${tag} has no <Variant name="${CONTROL_KEY}">, the control.`);
  }
  if (!KEY_PATTERN.test(id)) {
    logger?.warn(`${tag}: the id must be an experiment key, such as homepage-hero.`);
    return control;
  }
  if (assignments === null) {
    logger?.warn(
      `${tag} got no variants from the Damascus proxy, so everyone sees control. Export damascusProxy() from proxy.ts and keep this page dynamic.`,
    );
    return control;
  }
  const assignment = Object.hasOwn(assignments, id) ? assignments[id] : undefined;
  if (assignment === undefined) {
    return control;
  }
  if (!isPlain && !variants.has(assignment.variant)) {
    logger?.warn(
      `${tag} has no <Variant name="${assignment.variant}">, so it shows control, uncounted.`,
    );
    return (
      <Marker id={id} variant={CONTROL_KEY} assignment={assignment} isCounted={false}>
        {control}
      </Marker>
    );
  }
  return (
    <Marker
      id={id}
      variant={assignment.variant}
      assignment={assignment}
      isCounted={assignment.counted}
    >
      {isPlain ? children : variants.get(assignment.variant)}
    </Marker>
  );
}

/**
 * Shows each visitor one variant, picked by proxy.ts before the page renders,
 * so nothing swaps in the browser. Reading the request makes the page dynamic.
 */
export async function Experiment({ id, children }: ExperimentProps): Promise<ReactNode> {
  const requestHeaders = await headers();
  const assignments = parseState(requestHeaders.get(STATE_HEADER));
  return renderExperiment({ id, children, assignments }, devLogger());
}
