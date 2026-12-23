import { goalDefinitionSchema } from '@damascus/core/schema';
import { z } from 'zod';

/**
 * The shapes this app reads from the Worker's API: only the fields it uses.
 * Fields it doesn't know are dropped, so a newer Worker can add more.
 */

export const EXPERIMENT_STATUSES = ['draft', 'running', 'paused', 'completed', 'archived'] as const;

export const sessionSchema = z.object({
  signedIn: z.boolean(),
  expiresAt: z.string().nullable(),
});
export type SessionInfo = z.infer<typeof sessionSchema>;

export const signedInSchema = z.object({ expiresAt: z.string() });

/** What the Worker's /health route says about itself. */
export const healthSchema = z.object({ version: z.string() });
export const signedOutSchema = z.object({ signedIn: z.literal(false) });

export const siteSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  name: z.string(),
  domain: z.string(),
  platform: z.string(),
});
export type Site = z.infer<typeof siteSchema>;

const variantSchema = z.object({
  key: z.string(),
  name: z.string(),
  weight: z.number(),
});
export type Variant = z.infer<typeof variantSchema>;

export const experimentSchema = z.object({
  id: z.string(),
  siteId: z.string(),
  key: z.string(),
  name: z.string(),
  hypothesis: z.string().nullable(),
  status: z.enum(EXPERIMENT_STATUSES),
  page: z.object({ match: z.string(), path: z.string(), ignoreQuery: z.boolean().optional() }),
  /**
   * Who the test is for, kept as sent, so a rule a newer Worker adds can't
   * break the list. The edit sheet checks it before showing it.
   */
  audience: z.unknown(),
  traffic: z.number(),
  variants: z.array(variantSchema).min(1),
  primaryGoal: z.string(),
  /** Keys of the other goals the test measures. Older Workers don't send them. */
  secondaryGoals: z.array(z.string()).default([]),
  winner: z.string().nullable(),
  period: z.number(),
  periodStartedAt: z.string().nullable(),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  updatedAt: z.string(),
});
export type Experiment = z.infer<typeof experimentSchema>;

/** A conversion the site's tests can measure, as the manifest defines it, plus where it lives. */
export const goalSchema = z.intersection(
  z.object({ id: z.string(), siteId: z.string() }),
  goalDefinitionSchema,
);
export type Goal = z.infer<typeof goalSchema>;

/** What people wrote about a test. `updatedAt` is null until someone saves a write-up. */
export const findingSchema = z.object({
  experimentId: z.string(),
  headline: z.string(),
  learned: z.array(z.string()),
  next: z.array(z.string()),
  tags: z.array(z.string()),
  updatedAt: z.string().nullable(),
});
export type Finding = z.infer<typeof findingSchema>;

/** How many conversions one goal counted in a window of days. */
export const conversionCountSchema = z.object({ goalId: z.string(), conversions: z.number() });
export type ConversionCount = z.infer<typeof conversionCountSchema>;

export const VERDICT_STATUSES = ['waiting', 'no_winner_yet', 'likely_winner', 'winner'] as const;
export type VerdictStatus = (typeof VERDICT_STATUSES)[number];

const variantResultSchema = z.object({
  key: z.string(),
  visitors: z.number(),
  conversions: z.number(),
  rate: z.number().nullable(),
  uplift: z.number().nullable(),
  chanceToBeatControl: z.number().nullable(),
  chanceToBeBest: z.number().nullable(),
});
export type VariantResult = z.infer<typeof variantResultSchema>;

const verdictSchema = z.object({
  status: z.enum(VERDICT_STATUSES),
  leader: z.string().nullable(),
  chance: z.number(),
  conditions: z.object({ chance: z.boolean(), days: z.boolean(), conversions: z.boolean() }),
  days: z.number(),
  minConversions: z.number(),
  daysRemaining: z.number().nullable(),
});
export type Verdict = z.infer<typeof verdictSchema>;

const analysisSchema = z.object({
  variants: z.array(variantResultSchema).min(1),
  // Only what the app shows: the chi-square itself can be Infinity, which JSON sends as null.
  srm: z.object({ mismatch: z.boolean(), shares: z.array(z.number()) }),
  verdict: verdictSchema,
});
export type Analysis = z.infer<typeof analysisSchema>;

const goalResultSchema = z.object({
  key: z.string(),
  name: z.string(),
  isPrimary: z.boolean(),
  analysis: analysisSchema,
});
export type GoalResult = z.infer<typeof goalResultSchema>;

export const resultsSchema = z.object({
  experiment: z.object({ id: z.string(), period: z.number(), periodStartedAt: z.string() }),
  goals: z.array(goalResultSchema),
});
export type Results = z.infer<typeof resultsSchema>;
