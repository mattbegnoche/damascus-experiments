import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { requireAuth } from '../../auth/middleware';
import { failure, success } from '../../envelope';
import { clientIp, rateLimit } from '../../rate-limit';
import type { AppEnv } from '../../types';
import { experimentRoutes } from './experiments';
import { goalRoutes } from './goals';
import { sessionRoutes } from './session';
import { siteRoutes } from './sites';
import { workspaceRoutes } from './workspaces';

const MAX_API_BODY_BYTES = 64 * 1024;

/**
 * `/api/*`: rate-limited by client IP before any token or cookie check, so
 * guessing is slow too. Every answer is private to the caller: browsers and
 * proxies must not store it, or read it as anything but JSON.
 */
export const apiRoutes = new Hono<AppEnv>()
  .use('*', async (c, next) => {
    await next();
    c.header('cache-control', 'no-store');
    c.header('x-content-type-options', 'nosniff');
  })
  .use(
    '*',
    bodyLimit({
      maxSize: MAX_API_BODY_BYTES,
      onError: (c) => failure(c, 413, 'too_large', 'Request bodies are limited to 64 KB'),
    }),
  )
  .use(
    '*',
    rateLimit(
      (env) => env.API_LIMITER,
      (c) => `api:${clientIp(c)}`,
    ),
  )
  .route('/session', sessionRoutes)
  .use('*', requireAuth)
  .get('/session', (c) =>
    success(c, { signedIn: true, expiresAt: c.get('session')?.expiresAt ?? null }),
  )
  .route('/workspaces', workspaceRoutes)
  .route('/sites', siteRoutes)
  .route('/goals', goalRoutes)
  .route('/experiments', experimentRoutes);
