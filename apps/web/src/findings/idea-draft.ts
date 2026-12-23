import type { Experiment, Finding } from '../api/schemas';
import type { ExperimentDraft } from '../experiments/form/experiment-draft';
import { asSentence } from '../format';

/** The longest name the Worker takes for a test. */
const NAME_MAX_LENGTH = 120;
const ELLIPSIS = '…';

/** A test's name from an idea: its text without a closing full stop, cut at a word if too long. */
export function nameFromIdea(idea: string): string {
  const text = idea.trim().replace(/\.+$/, '').trimEnd();
  if (text.length <= NAME_MAX_LENGTH) {
    return text;
  }
  const room = text.slice(0, NAME_MAX_LENGTH - ELLIPSIS.length);
  const lastSpace = room.lastIndexOf(' ');
  const cut = lastSpace > 0 ? room.slice(0, lastSpace) : room;
  return `${cut.trimEnd()}${ELLIPSIS}`;
}

/**
 * Where a test drafted from a finished test's idea starts: named after the
 * idea, counting the same goal, with a hypothesis that says what it builds on.
 */
export function draftFromIdea(
  idea: string,
  experiment: Experiment,
  finding: Finding,
): Partial<ExperimentDraft> {
  const headline = finding.headline.trim();
  const source = `Builds on “${experiment.name}”`;
  return {
    name: nameFromIdea(idea),
    hypothesis: headline === '' ? `${source}.` : `${source}: ${asSentence(headline)}`,
    primaryGoal: experiment.primaryGoal,
  };
}
