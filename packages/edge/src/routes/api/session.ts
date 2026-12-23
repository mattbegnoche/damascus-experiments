import { Hono } from 'hono';
import { z } from 'zod';
import { requireSameOrigin } from '../../auth/origin';
import { clearSession, createSession, isSecureRequest } from '../../auth/session';
import { configuredToken, tokenMatches } from '../../auth/token';
import { success } from '../../envelope';
import { ApiError } from '../../errors';
import { log } from '../../log';
import type { AppEnv } from '../../types';
import { readJson } from '../../validate';

/** Far longer than any real token; a longer one isn't worth hashing. */
const MAX_TOKEN_LENGTH = 1024;
const signInSchema = z.object({ token: z.string().min(1).max(MAX_TOKEN_LENGTH) });

/**
 * Signing the web app in and out. Mounted ahead of the API's auth check: the
 * API token is what signs a browser in, and signing out needs no session.
 */
export const sessionRoutes = new Hono<AppEnv>()
  .post('/', async (c) => {
    requireSameOrigin(c);
    const expected = configuredToken(c.env);
    const { token } = await readJson(c, signInSchema);
    if (!(await tokenMatches(token, expected))) {
      log.warn('sign_in_failed');
      throw new ApiError(401, 'unauthorized', "That isn't this Worker's API token");
    }
    const { cookie, session } = await createSession(expected, {
      now: Date.now(),
      isSecure: isSecureRequest(c),
    });
    c.header('set-cookie', cookie, { append: true });
    return success(c, session);
  })
  .delete('/', (c) => {
    requireSameOrigin(c);
    clearSession(c);
    return success(c, { signedIn: false });
  });
