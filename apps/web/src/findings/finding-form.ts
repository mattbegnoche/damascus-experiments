import type { FindingInput } from '@damascus/core';
import { FINDING_LIMITS, findingInputSchema } from '@damascus/core/schema';
import type { Finding } from '../api/schemas';

/** The edit sheet's fields, as typed. */
export interface FindingDraft {
  readonly headline: string;
  /** One point per line. */
  readonly learned: string;
  /** One idea per line. */
  readonly next: string;
  /** Separated by commas. */
  readonly tags: string;
}

export type FindingField = keyof FindingDraft;
export type FindingErrors = Partial<Record<FindingField, string>>;

export type FindingDraftResult =
  | { readonly ok: true; readonly input: FindingInput }
  | { readonly ok: false; readonly errors: FindingErrors };

const FIELDS: readonly FindingField[] = ['headline', 'learned', 'next', 'tags'];
const LINE_BREAK = /\r?\n/;
const TAG_SEPARATOR = ',';

export function draftFromFinding(finding: Finding): FindingDraft {
  return {
    headline: finding.headline,
    learned: finding.learned.join('\n'),
    next: finding.next.join('\n'),
    tags: finding.tags.join(', '),
  };
}

function lines(text: string): string[] {
  return text
    .split(LINE_BREAK)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** Each tag once, spelled as it first appears, whatever the case. */
function tagList(text: string): string[] {
  const tags = text
    .split(TAG_SEPARATOR)
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
  return tags.filter(
    (tag, index) => tags.findIndex((other) => other.toLowerCase() === tag.toLowerCase()) === index,
  );
}

function isFindingField(value: PropertyKey | undefined): value is FindingField {
  return FIELDS.some((field) => field === value);
}

/** What to say about a field the Worker would refuse: the whole of it, or one line or tag. */
function messageFor(field: FindingField, isItem: boolean): string {
  switch (field) {
    case 'headline':
      return `Use at most ${FINDING_LIMITS.headline} characters.`;
    case 'tags':
      return isItem
        ? `Use at most ${FINDING_LIMITS.tag} characters in a tag.`
        : `Use at most ${FINDING_LIMITS.tags} tags.`;
    default:
      return isItem
        ? `Use at most ${FINDING_LIMITS.item} characters on a line.`
        : `Use at most ${FINDING_LIMITS.items} lines.`;
  }
}

/**
 * Turns the fields into what the Worker takes: one point or idea per line,
 * blank lines dropped, tags split at commas. It checks with the Worker's own
 * schema, and says what is wrong with each field once.
 */
export function validateFindingDraft(draft: FindingDraft): FindingDraftResult {
  const result = findingInputSchema.safeParse({
    headline: draft.headline,
    learned: lines(draft.learned),
    next: lines(draft.next),
    tags: tagList(draft.tags),
  });
  if (result.success) {
    return { ok: true, input: result.data };
  }
  const problems = result.error.issues.flatMap((issue) => {
    const [field] = issue.path;
    return isFindingField(field) ? [{ field, isItem: issue.path.length > 1 }] : [];
  });
  const firstPerField = problems.filter(
    (problem, index) => problems.findIndex((other) => other.field === problem.field) === index,
  );
  return {
    ok: false,
    errors: Object.fromEntries(
      firstPerField.map(({ field, isItem }) => [field, messageFor(field, isItem)]),
    ),
  };
}
