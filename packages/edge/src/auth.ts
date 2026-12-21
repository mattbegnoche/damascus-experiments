import type { MiddlewareHandler } from 'hono';
import { ApiError } from './errors';
import type { AppEnv } from './types';

/** Long enough that guessing is hopeless, even before rate limiting. */
export const MIN_TOKEN_LENGTH = 32;
const BEARER = /^Bearer\s+(\S+)\s*$/i;
const encoder = new TextEncoder();

function digest(value: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', encoder.encode(value));
}

/**
 * Requires `Authorization: Bearer <API_TOKEN>`. Compares SHA-256 digests in
 * constant time, so neither the token nor its length leaks through timing.
 */
export const requireToken: MiddlewareHandler<AppEnv> = async (c, next) => {
  const expected = c.env.API_TOKEN ?? '';
  if (expected.length < MIN_TOKEN_LENGTH) {
    throw new ApiError(
      503,
      'not_configured',
      `Set an API_TOKEN secret of at least ${MIN_TOKEN_LENGTH} characters: wrangler secret put API_TOKEN`,
    );
  }
  const supplied = BEARER.exec(c.req.header('authorization') ?? '')?.[1] ?? '';
  const [suppliedDigest, expectedDigest] = await Promise.all([digest(supplied), digest(expected)]);
  if (!crypto.subtle.timingSafeEqual(suppliedDigest, expectedDigest)) {
    throw new ApiError(401, 'unauthorized', 'Send Authorization: Bearer <API_TOKEN>');
  }
  await next();
};
