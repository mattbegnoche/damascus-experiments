import type { MiddlewareHandler } from 'hono';
import { ApiError } from '../errors';
import type { AppEnv } from '../types';
import { requireSameOrigin } from './origin';
import { readSession } from './session';
import { configuredToken, tokenMatches } from './token';

const BEARER = /^Bearer\s+(\S+)\s*$/i;

function unauthorized(): ApiError {
  return new ApiError(
    401,
    'unauthorized',
    'Sign in to the web app, or send Authorization: Bearer <API_TOKEN>',
  );
}

/**
 * `/api` takes either `Authorization: Bearer <API_TOKEN>`, for scripts, or the
 * web app's session cookie. A request with an Authorization header is judged
 * on that header alone.
 */
export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const expected = configuredToken(c.env);
  const authorization = c.req.header('authorization');
  if (authorization !== undefined) {
    const supplied = BEARER.exec(authorization)?.[1] ?? '';
    if (!(await tokenMatches(supplied, expected))) {
      throw unauthorized();
    }
    c.set('session', null);
    await next();
    return;
  }
  const session = await readSession(c, expected, Date.now());
  if (!session) {
    throw unauthorized();
  }
  requireSameOrigin(c);
  c.set('session', session);
  await next();
};
