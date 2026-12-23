import type { ContentfulStatusCode } from 'hono/utils/http-status';

export interface Issue {
  readonly path: string;
  readonly message: string;
}

/** An error the API reports to the caller, with a stable machine-readable code. */
export class ApiError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: string,
    message: string,
    readonly issues?: readonly Issue[],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function notFound(what: string): ApiError {
  return new ApiError(404, 'not_found', `${what} not found`);
}

const UNIQUE_MESSAGES: Readonly<Record<string, string>> = {
  goals: 'This site already has a goal with that key',
  experiments: 'This site already has an experiment with that key',
};

/** Turns D1 constraint failures into API errors; anything else stays unexpected. */
export function fromDatabaseError(error: unknown): ApiError | null {
  const message = error instanceof Error ? error.message : String(error);
  const unique = /UNIQUE constraint failed: (\w+)\./.exec(message);
  if (unique) {
    return new ApiError(409, 'conflict', UNIQUE_MESSAGES[unique[1] ?? ''] ?? 'That already exists');
  }
  if (message.includes('FOREIGN KEY constraint failed')) {
    return new ApiError(409, 'in_use', 'Something else still refers to this');
  }
  return null;
}
