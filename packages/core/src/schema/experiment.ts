import { z } from 'zod';
import { CONTROL_KEY } from '../constants';
import { audienceSchema } from './audience';
import { hasSomeField, keySchema, nameSchema, variantKeySchema } from './common';
import { pageMatchSchema } from './page';

export const EXPERIMENT_STATUSES = ['draft', 'running', 'paused', 'completed', 'archived'] as const;
export type ExperimentStatus = (typeof EXPERIMENT_STATUSES)[number];

/** Split URL and multivariate tests come in a later phase. */
export const EXPERIMENT_TYPES = ['ab'] as const;
export type ExperimentType = (typeof EXPERIMENT_TYPES)[number];

export const MIN_VARIANTS = 2;
export const MAX_VARIANTS = 8;
const TOTAL_WEIGHT = 100;
const MAX_SECONDARY_GOALS = 10;

export const variantSchema = z.object({
  key: variantKeySchema,
  name: nameSchema,
  weight: z.number().int().min(0).max(TOTAL_WEIGHT),
});

export type Variant = z.infer<typeof variantSchema>;

export const variantsSchema = z
  .array(variantSchema)
  .min(MIN_VARIANTS)
  .max(MAX_VARIANTS)
  .superRefine((variants, ctx) => {
    if (variants[0]?.key !== CONTROL_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: [0, 'key'],
        message: 'Control comes first, with the key "a"',
      });
    }
    const keys = variants.map((variant) => variant.key);
    if (new Set(keys).size !== keys.length) {
      ctx.addIssue({ code: 'custom', message: 'Each variant needs its own key' });
    }
    const total = variants.reduce((sum, variant) => sum + variant.weight, 0);
    if (total !== TOTAL_WEIGHT) {
      ctx.addIssue({
        code: 'custom',
        message: `Weights add up to ${total}; they must add up to 100`,
      });
    }
  });

const trafficSchema = z.number().int().min(0).max(100);
const secondaryGoalsSchema = z.array(keySchema).max(MAX_SECONDARY_GOALS);

const fields = {
  key: keySchema,
  name: nameSchema,
  hypothesis: z.string().trim().max(2_000).optional(),
  page: pageMatchSchema,
  variants: variantsSchema,
  /** Goal keys. The primary goal decides the verdict. */
  primaryGoal: keySchema,
};

export const experimentInputSchema = z.strictObject({
  ...fields,
  type: z.enum(EXPERIMENT_TYPES).default('ab'),
  audience: audienceSchema.nullable().default(null),
  traffic: trafficSchema.default(100),
  secondaryGoals: secondaryGoalsSchema.default([]),
});

/**
 * Edits to an experiment. Nothing has a default, so a field left out stays as
 * it is. The Worker decides which edits a running test accepts.
 */
export const experimentUpdateSchema = z
  .strictObject({
    name: fields.name.optional(),
    hypothesis: fields.hypothesis,
    page: fields.page.optional(),
    variants: fields.variants.optional(),
    primaryGoal: fields.primaryGoal.optional(),
    audience: audienceSchema.nullable().optional(),
    traffic: trafficSchema.optional(),
    secondaryGoals: secondaryGoalsSchema.optional(),
  })
  .refine(hasSomeField, 'Change at least one field');

export const declareWinnerSchema = z.strictObject({ variant: variantKeySchema });

export type ExperimentInput = z.infer<typeof experimentInputSchema>;
export type ExperimentUpdate = z.infer<typeof experimentUpdateSchema>;
