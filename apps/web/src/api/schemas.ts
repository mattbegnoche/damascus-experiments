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
  page: z.object({ match: z.string(), path: z.string() }),
  traffic: z.number(),
  variants: z.array(variantSchema).min(1),
  primaryGoal: z.string(),
  winner: z.string().nullable(),
  period: z.number(),
  periodStartedAt: z.string().nullable(),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  updatedAt: z.string(),
});
export type Experiment = z.infer<typeof experimentSchema>;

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
