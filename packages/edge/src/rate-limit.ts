import type { Context, MiddlewareHandler } from 'hono';
import { ApiError } from './errors';
import type { AppEnv } from './types';

export function clientIp(c: Context): string {
  return c.req.header('cf-connecting-ip') ?? 'unknown';
}

/** Rejects a request once its key passes the binding's limit (counted per Cloudflare location). */
export function rateLimit(
  pick: (env: Env) => RateLimit | undefined,
  keyOf: (c: Context<AppEnv>) => string,
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const limiter = pick(c.env);
    if (limiter && !(await limiter.limit({ key: keyOf(c) })).success) {
      throw new ApiError(429, 'rate_limited', 'Too many requests; try again in a minute');
    }
    await next();
  };
}
