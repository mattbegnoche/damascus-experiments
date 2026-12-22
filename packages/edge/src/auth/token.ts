import { ApiError } from '../errors';

/** Long enough that guessing is hopeless, even before rate limiting. */
export const MIN_TOKEN_LENGTH = 32;
const encoder = new TextEncoder();

function digest(value: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', encoder.encode(value));
}

/** The API_TOKEN secret. Without one that is long enough, the API stays shut. */
export function configuredToken(env: Env): string {
  const token = env.API_TOKEN ?? '';
  if (token.length < MIN_TOKEN_LENGTH) {
    throw new ApiError(
      503,
      'not_configured',
      `Set an API_TOKEN secret of at least ${MIN_TOKEN_LENGTH} characters: wrangler secret put API_TOKEN`,
    );
  }
  return token;
}

/**
 * Compares SHA-256 digests in constant time, so neither the token nor its
 * length leaks through timing.
 */
export async function tokenMatches(supplied: string, expected: string): Promise<boolean> {
  const [suppliedDigest, expectedDigest] = await Promise.all([digest(supplied), digest(expected)]);
  return crypto.subtle.timingSafeEqual(suppliedDigest, expectedDigest);
}
