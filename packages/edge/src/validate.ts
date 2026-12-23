import type { IdKind } from '@damascus/core';
import { idSchema } from '@damascus/core/schema';
import type { Context } from 'hono';
import type { z } from 'zod';
import { ApiError, notFound } from './errors';

export function parseWith<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError(
      400,
      'invalid_input',
      'Some fields are missing or invalid',
      result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  }
  return result.data;
}

export async function readJson<S extends z.ZodType>(c: Context, schema: S): Promise<z.output<S>> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    throw new ApiError(400, 'invalid_json', 'Send a JSON body with Content-Type: application/json');
  }
  return parseWith(schema, body);
}

const LABELS: Readonly<Record<IdKind, string>> = {
  workspace: 'Workspace',
  site: 'Site',
  experiment: 'Experiment',
  goal: 'Goal',
};

/** A path ID of the given kind; anything malformed is simply not found. */
export function idParam(c: Context, name: string, kind: IdKind): string {
  const value = c.req.param(name) ?? '';
  if (!idSchema(kind).safeParse(value).success) {
    throw notFound(LABELS[kind]);
  }
  return value;
}
