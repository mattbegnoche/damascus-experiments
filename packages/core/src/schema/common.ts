import { z } from 'zod';
import type { IdKind } from '../ids';
import { ID_PREFIXES } from '../ids';
import { KEY_PATTERN, VARIANT_KEY_PATTERN, VID_PATTERN } from '../patterns';

export function idSchema(kind: IdKind): z.ZodString {
  return z
    .string()
    .regex(new RegExp(`^${ID_PREFIXES[kind]}_[0-9A-Za-z]{12,32}$`), `Not a ${kind} ID`);
}

export const keySchema = z
  .string()
  .regex(
    KEY_PATTERN,
    'Use 1 to 63 lowercase letters, digits and dashes, starting with a letter or digit',
  );

export const variantKeySchema = z
  .string()
  .regex(
    VARIANT_KEY_PATTERN,
    'Use 1 to 32 lowercase letters, digits and dashes, starting with a letter',
  );

export const vidSchema = z.string().regex(VID_PATTERN, 'Not a visitor ID');

export const nameSchema = z.string().trim().min(1, 'Give it a name').max(120);

export const DEVICES = ['desktop', 'tablet', 'mobile'] as const;
export type Device = (typeof DEVICES)[number];

/** Rejects an update with nothing in it. */
export function hasSomeField(value: object): boolean {
  return Object.values(value).some((field) => field !== undefined);
}
