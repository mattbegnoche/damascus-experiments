import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { Issue } from './errors';

export interface Success<T> {
  readonly ok: true;
  readonly data: T;
  readonly meta?: { readonly count: number };
}

export interface Failure {
  readonly ok: false;
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly issues?: readonly Issue[];
  };
}

export function success<T>(c: Context, data: T, status: 200 | 201 = 200): Response {
  const body: Success<T> = { ok: true, data };
  return c.json(body, status);
}

export function successList<T>(c: Context, data: readonly T[]): Response {
  const body: Success<readonly T[]> = { ok: true, data, meta: { count: data.length } };
  return c.json(body, 200);
}

export function failure(
  c: Context,
  status: ContentfulStatusCode,
  code: string,
  message: string,
  issues?: readonly Issue[],
): Response {
  const body: Failure = { ok: false, error: { code, message, ...(issues ? { issues } : {}) } };
  return c.json(body, status);
}
