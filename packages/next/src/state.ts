import { KEY_PATTERN, VARIANT_KEY_PATTERN } from '@damascus/core';
import type { Assignments } from '@damascus/core/server';
import { z } from 'zod';

/**
 * The request header proxy.ts uses to hand each request's variants to server
 * components. The proxy always replaces whatever the visitor sent, but a route
 * the proxy skips still sees the visitor's own value, so it is checked here.
 */
export const STATE_HEADER = 'x-dx-state';

/** Far more than a page's tests need. */
const MAX_STATE_LENGTH = 8 * 1024;

const stateSchema = z.object({
  assignments: z.record(
    z.string().regex(KEY_PATTERN),
    z.object({
      variant: z.string().regex(VARIANT_KEY_PATTERN),
      period: z.number().int().positive(),
      counted: z.boolean(),
      forced: z.boolean(),
    }),
  ),
});

export function serializeState(assignments: Assignments): string {
  return JSON.stringify({ assignments });
}

/** The variants proxy.ts picked for this request, or null when it didn't run. */
export function parseState(value: string | null): Assignments | null {
  if (value === null || value.length > MAX_STATE_LENGTH) {
    return null;
  }
  try {
    const parsed = stateSchema.safeParse(JSON.parse(value));
    return parsed.success ? parsed.data.assignments : null;
  } catch {
    return null;
  }
}
