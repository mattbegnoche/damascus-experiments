import { z } from 'zod';
import { MAX_CONVERSION_VALUE, MAX_EVENT_PATH_LENGTH, MAX_EVENTS } from '../constants';
import { DEVICES, idSchema, keySchema, variantKeySchema, vidSchema } from './common';

export { MAX_BATCH_BYTES, MAX_EVENTS } from '../constants';

const MAX_PERIOD = 1_000_000;

/** A visitor saw a test: experiment key, variant key, results period. */
export const exposureEventSchema = z.object({
  t: z.literal('x'),
  k: keySchema,
  b: variantKeySchema,
  p: z.number().int().min(1).max(MAX_PERIOD),
});

/** A visitor converted on a goal, with an optional value. */
export const conversionEventSchema = z.object({
  t: z.literal('c'),
  g: keySchema,
  n: z.number().min(0).max(MAX_CONVERSION_VALUE).optional(),
});

/** The body of `POST /e`, sent by the browser runtime as text/plain JSON. */
export const eventBatchSchema = z.object({
  s: idSchema('site'),
  v: vidSchema,
  e: z
    .array(z.discriminatedUnion('t', [exposureEventSchema, conversionEventSchema]))
    .min(1)
    .max(MAX_EVENTS),
  d: z.enum(DEVICES).optional(),
  u: z.string().max(MAX_EVENT_PATH_LENGTH).optional(),
});

export type ExposureEvent = z.infer<typeof exposureEventSchema>;
export type ConversionEvent = z.infer<typeof conversionEventSchema>;
export type EventBatch = z.infer<typeof eventBatchSchema>;
