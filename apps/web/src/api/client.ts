import { z } from 'zod';

/** The status of a request that never got an answer. */
const NO_ANSWER = 0;
const UNAUTHORIZED = 401;

/** What the Worker said went wrong, or why the app couldn't hear it. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }

  /** The session is missing or has run out, so the app should sign in again. */
  get isUnauthorized(): boolean {
    return this.status === UNAUTHORIZED;
  }
}

const failureSchema = z.object({
  ok: z.literal(false),
  error: z.object({ code: z.string(), message: z.string() }),
});

const successSchema = z.object({ ok: z.literal(true), data: z.unknown() });

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiRequestOptions {
  readonly method?: HttpMethod;
  /** Sent as JSON. */
  readonly body?: unknown;
}

async function readPayload(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    // Not JSON, such as a proxy's error page. The caller reports the status instead.
    return null;
  }
}

async function send(url: string, method: HttpMethod, body: unknown): Promise<Response> {
  const headers = new Headers({ accept: 'application/json' });
  if (body !== undefined) {
    headers.set('content-type', 'application/json');
  }
  try {
    return await fetch(url, {
      method,
      headers,
      credentials: 'same-origin',
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (cause) {
    throw new ApiError(
      NO_ANSWER,
      'network',
      "Couldn't reach your Worker. Check your connection and try again.",
      { cause },
    );
  }
}

/**
 * Calls a path on the Worker that serves this app, with the session cookie,
 * and checks the answer against `schema`. An answer in any other shape is an
 * error, never data.
 */
export async function workerRequest<S extends z.ZodType>(
  url: string,
  schema: S,
  { method = 'GET', body }: ApiRequestOptions = {},
): Promise<z.output<S>> {
  const response = await send(url, method, body);
  const payload = await readPayload(response);
  if (!response.ok) {
    const failure = failureSchema.safeParse(payload);
    throw failure.success
      ? new ApiError(response.status, failure.data.error.code, failure.data.error.message)
      : new ApiError(
          response.status,
          'http_error',
          `Your Worker answered with HTTP ${response.status}.`,
        );
  }
  const envelope = successSchema.safeParse(payload);
  const result = envelope.success ? schema.safeParse(envelope.data.data) : undefined;
  if (!result?.success) {
    throw new ApiError(
      response.status,
      'unexpected_response',
      "Your Worker's answer isn't in the shape this app expects. Deploy the app and the Worker together.",
    );
  }
  return result.data;
}

/** Calls the Worker's API: `path` is the part after /api. */
export function apiRequest<S extends z.ZodType>(
  path: string,
  schema: S,
  options: ApiRequestOptions = {},
): Promise<z.output<S>> {
  return workerRequest(`/api${path}`, schema, options);
}
