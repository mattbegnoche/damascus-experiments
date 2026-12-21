import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { requireToken } from '../../auth';
import { failure } from '../../envelope';
import { clientIp, rateLimit } from '../../rate-limit';
import type { AppEnv } from '../../types';
import { experimentRoutes } from './experiments';
import { goalRoutes } from './goals';
import { siteRoutes } from './sites';
import { workspaceRoutes } from './workspaces';

const MAX_API_BODY_BYTES = 64 * 1024;

/** `/api/*`: rate-limited by client IP before the token check, so guessing is slow too. */
export const apiRoutes = new Hono<AppEnv>()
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
  .use('*', requireToken)
  .route('/workspaces', workspaceRoutes)
  .route('/sites', siteRoutes)
  .route('/goals', goalRoutes)
  .route('/experiments', experimentRoutes);
