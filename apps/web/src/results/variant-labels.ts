import type { Variant } from '../api/schemas';

export interface VariantLabel {
  readonly key: string;
  /** "Control", "Variant B", or the variant's own name when its key is a word. */
  readonly title: string;
  /** The variant's own name, when the title doesn't already say it. */
  readonly detail: string | undefined;
}

const CONTROL_TITLE = 'Control';

function titleFor(variant: Variant, index: number): string {
  if (index === 0) {
    return CONTROL_TITLE;
  }
  return variant.key.length === 1 ? `Variant ${variant.key.toUpperCase()}` : variant.name;
}

/** How the screens name each variant, control first, as in "Variant B “Ship pages faster”". */
export function labelVariants(variants: readonly Variant[]): VariantLabel[] {
  return variants.map((variant, index) => {
    const title = titleFor(variant, index);
    const isSameName = variant.name.toLowerCase() === title.toLowerCase();
    return { key: variant.key, title, detail: isSameName ? undefined : variant.name };
  });
}

/** Titles by variant key, for sentences such as "Variant B is ahead". */
export function titlesByKey(labels: readonly VariantLabel[]): ReadonlyMap<string, string> {
  return new Map(labels.map((label) => [label.key, label.title]));
}
