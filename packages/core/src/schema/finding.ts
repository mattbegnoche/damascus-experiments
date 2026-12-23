import { z } from 'zod';

/** What a write-up can hold, so it fits a page and an agent's context. */
export const FINDING_LIMITS = {
  headline: 200,
  item: 500,
  items: 10,
  tag: 32,
  tags: 12,
} as const;

const itemSchema = z
  .string()
  .trim()
  .min(1, 'Write something or remove the line')
  .max(FINDING_LIMITS.item);

/**
 * What people write about a finished test: the finding in one sentence, what
 * they learned, what to test next and tags that relate it to other tests.
 * The numbers come from the results, so they aren't kept here.
 */
export const findingInputSchema = z.strictObject({
  headline: z.string().trim().max(FINDING_LIMITS.headline).default(''),
  learned: z.array(itemSchema).max(FINDING_LIMITS.items).default([]),
  next: z.array(itemSchema).max(FINDING_LIMITS.items).default([]),
  tags: z
    .array(z.string().trim().min(1).max(FINDING_LIMITS.tag))
    .max(FINDING_LIMITS.tags)
    .default([]),
});

export type FindingInput = z.infer<typeof findingInputSchema>;
