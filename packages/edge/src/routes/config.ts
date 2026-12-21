import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { failure } from '../envelope';
import { getSnapshot, isSiteId } from '../manifest-store';
import { clientIp, rateLimit } from '../rate-limit';
import type { AppEnv } from '../types';

/** Browsers may cache the manifest briefly; SDK servers keep their own 30-second copy. */
const MANIFEST_CACHE_CONTROL = 'public, max-age=60';

export const configRoutes = new Hono<AppEnv>()
  .use('/config/*', cors({ origin: '*', allowMethods: ['GET'], maxAge: 86_400 }))
  .use(
    '/config/*',
    rateLimit(
      (env) => env.PUBLIC_LIMITER,
      (c) => `config:${clientIp(c)}`,
    ),
  )
  .get('/config/:siteId', async (c) => {
    const siteId = c.req.param('siteId');
    const snapshot = isSiteId(siteId) ? await getSnapshot(c.env, siteId) : null;
    if (!snapshot) {
      return failure(c, 404, 'not_found', 'Site not found');
    }
    c.header('cache-control', MANIFEST_CACHE_CONTROL);
    return c.json(snapshot.manifest);
  });
