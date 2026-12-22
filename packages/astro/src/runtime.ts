import { CONTROL_KEY, KEY_PATTERN, VARIANT_KEY_PATTERN } from '@damascus/core';
import type { Assignment, Logger } from '@damascus/core/server';
import type { DamascusLocals } from './locals';

export { consoleLogger } from '@damascus/core/server';

/** Each <Variant> renders between these comments; the <Experiment> around it keeps one. */
const SEGMENT = /<!--@dx-variant:([a-z][a-z0-9-]{0,31})-->([\s\S]*?)<!--\/@dx-variant:\1-->/g;

export interface ExperimentInput {
  readonly id: string;
  /** The experiment's default slot, rendered: its <Variant> children. */
  readonly slot: string;
  readonly locals: DamascusLocals | undefined;
  readonly isPrerendered: boolean;
}

/** A <Variant>'s HTML, marked for its <Experiment>. A bad name is never shown. */
export function wrapVariant(name: string, html: string, logger?: Logger): string {
  if (!VARIANT_KEY_PATTERN.test(name)) {
    logger?.warn(
      `<Variant name="${name}"> is not a variant key, so it never shows. Use "a", "b" and so on.`,
    );
    return '';
  }
  return `<!--@dx-variant:${name}-->${html}<!--/@dx-variant:${name}-->`;
}

/** The HTML of each <Variant> in a rendered slot. The first of a name wins. */
export function variantSegments(html: string): ReadonlyMap<string, string> {
  const segments = new Map<string, string>();
  for (const [, name = '', content = ''] of html.matchAll(SEGMENT)) {
    if (!segments.has(name)) {
      segments.set(name, content);
    }
  }
  return segments;
}

function marker(
  id: string,
  variant: string,
  assignment: Assignment,
  isCounted: boolean,
  html: string,
): string {
  const flags = `${isCounted ? ' data-dx-count' : ''}${assignment.forced ? ' data-dx-forced' : ''}`;
  return `<div data-dx-exp="${id}" data-dx-variant="${variant}" data-dx-period="${assignment.period}"${flags} style="display:contents">${html}</div>`;
}

/**
 * What an <Experiment> renders: the visitor's variant inside the marker the
 * browser runtime counts. Control shows instead, uncounted, when the test isn't
 * running on this page, the page is prerendered, or the visitor's variant has
 * no <Variant> here.
 */
export function renderExperiment(input: ExperimentInput, logger?: Logger): string {
  const segments = variantSegments(input.slot);
  const control = segments.get(CONTROL_KEY) ?? '';
  const tag = `<Experiment id="${input.id}">`;
  if (!segments.has(CONTROL_KEY)) {
    logger?.warn(`${tag} has no <Variant name="${CONTROL_KEY}">, the control.`);
  }
  if (!KEY_PATTERN.test(input.id)) {
    logger?.warn(`${tag}: the id must be an experiment key, such as homepage-hero.`);
    return control;
  }
  if (input.isPrerendered) {
    logger?.warn(
      `${tag} is on a prerendered page, so everyone sees control. Add \`export const prerender = false\` to the page.`,
    );
    return control;
  }
  if (!input.locals) {
    logger?.warn(
      `${tag} found no Damascus middleware. Add damascus() to the integrations in astro.config.`,
    );
    return control;
  }
  const { assignments } = input.locals;
  const assignment = Object.hasOwn(assignments, input.id) ? assignments[input.id] : undefined;
  if (!assignment) {
    return control;
  }
  const chosen = segments.get(assignment.variant);
  if (chosen === undefined) {
    logger?.warn(
      `${tag} has no <Variant name="${assignment.variant}">, so it shows control, uncounted.`,
    );
    return marker(input.id, CONTROL_KEY, assignment, false, control);
  }
  return marker(input.id, assignment.variant, assignment, assignment.counted, chosen);
}
