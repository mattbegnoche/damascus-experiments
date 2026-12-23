import type { Analysis, Experiment, Variant } from '../../api/schemas';
import { formatChance, formatUplift } from '../../format';
import type { VariantLabel } from '../../results/variant-labels';
import { hasVisitors } from '../../results/verdict-copy';

export interface ConfirmCopy {
  readonly title: string;
  readonly description: string;
}

/** Said under the steps in the winner dialog, whichever variant wins. */
export const WINNER_NOTE = "This can't be undone. To try again, create a new test.";

const STOPS_COUNTING = 'The test stops counting. Its results stay here.';

function quoted(name: string): string {
  return `“${name}”`;
}

/** The variant the winner dialog starts on: whoever leads, else the first challenger. */
export function suggestedWinner(variants: readonly Variant[], analysis?: Analysis): string {
  const leader = analysis?.verdict.leader;
  if (leader && variants.some((variant) => variant.key === leader)) {
    return leader;
  }
  return (variants[1] ?? variants[0])?.key ?? '';
}

export function winnerTitle(title: string, isControl: boolean): string {
  return isControl ? 'Stop and Keep Control' : `Declare ${title} the Winner`;
}

/** What happens once a winner is declared: the test stops, the winner shows, and then it ships. */
export function winnerSteps(title: string, isControl: boolean): readonly string[] {
  return isControl
    ? [
        STOPS_COUNTING,
        'Every visitor sees control again right away.',
        "Take the test out of your site's code, then archive it.",
      ]
    : [
        STOPS_COUNTING,
        `Every visitor sees ${title} right away.`,
        `Ship ${title} in your site's code, then archive the test.`,
      ];
}

/**
 * The line under each choice in the winner dialog: how a challenger is doing
 * against control, once anyone has seen the test; until then, its own name.
 */
export function winnerChoiceDetail(
  label: VariantLabel,
  isControl: boolean,
  analysis?: Analysis,
): string | undefined {
  if (isControl) {
    return 'What visitors saw before the test';
  }
  const result = analysis?.variants.find((variant) => variant.key === label.key);
  if (analysis && hasVisitors(analysis) && result?.chanceToBeatControl != null) {
    return `${formatChance(result.chanceToBeatControl)} chance to beat control · ${formatUplift(result.uplift)}`;
  }
  return label.detail;
}

/**
 * What archiving does to visitors. An archived test leaves the site's config,
 * so the SDKs render control wherever the test is still in the code.
 */
export function archiveCopy(
  experiment: Experiment,
  titles: ReadonlyMap<string, string>,
): ConfirmCopy {
  const name = quoted(experiment.name);
  if (experiment.winner === null) {
    return {
      title: `Archive ${name} without a winner?`,
      description:
        "It ends for good, and wherever it's still in your site's code, visitors see control. Its results stay here.",
    };
  }
  if (experiment.winner === experiment.variants[0]?.key) {
    return {
      title: `Archive ${name}?`,
      description:
        "Visitors already see control. An archived test is left out of your site's config, and its results stay here.",
    };
  }
  const winner = titles.get(experiment.winner) ?? experiment.winner;
  return {
    title: `Archive ${name}?`,
    description: `Do this once ${winner} is in your site's code: an archived test is left out of your site's config, so wherever it's still in the code, visitors see control. Its results stay here.`,
  };
}

export function deleteDraftCopy(experiment: Experiment): ConfirmCopy {
  return {
    title: `Delete the draft ${quoted(experiment.name)}?`,
    description: "It was never launched, so no results are lost. This can't be undone.",
  };
}
