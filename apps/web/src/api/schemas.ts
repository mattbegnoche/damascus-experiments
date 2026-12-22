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
