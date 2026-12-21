import { z } from 'zod';
import { MANIFEST_VERSION } from '../constants';
import { audienceSchema } from './audience';
import { idSchema, keySchema, variantKeySchema } from './common';
import { MAX_VARIANTS } from './experiment';
import { goalDefinitionSchema } from './goal';
import { pageMatchSchema } from './page';
import { siteSettingsSchema } from './site';

export { MANIFEST_VERSION };

const MAX_MANIFEST_EXPERIMENTS = 100;
const MAX_MANIFEST_GOALS = 200;

/** The statuses a manifest carries. Drafts and archived tests are left out, so they show control. */
export const MANIFEST_STATUSES = ['running', 'paused', 'completed'] as const;

export const manifestExperimentSchema = z.object({
  key: keySchema,
  status: z.enum(MANIFEST_STATUSES),
  page: pageMatchSchema,
  audience: audienceSchema.optional(),
  traffic: z.number().min(0).max(100),
  variants: z
    .array(z.object({ key: variantKeySchema, weight: z.number().min(0).max(100) }))
    .min(1)
    .max(MAX_VARIANTS),
  /** Completed tests show their winner to everyone until its markup ships. */
  winner: variantKeySchema.optional(),
  period: z.number().int().min(1),
});

/** What `GET /config/:siteId` returns: everything an SDK needs to assign and track. */
export const manifestSchema = z.object({
  v: z.literal(MANIFEST_VERSION),
  site: idSchema('site'),
  rev: z.number().int().nonnegative(),
  settings: siteSettingsSchema,
  experiments: z.array(manifestExperimentSchema).max(MAX_MANIFEST_EXPERIMENTS),
  goals: z.array(goalDefinitionSchema).max(MAX_MANIFEST_GOALS),
});

export type ManifestExperiment = z.infer<typeof manifestExperimentSchema>;
export type Manifest = z.infer<typeof manifestSchema>;
