import { Hono } from 'hono';
import { failure } from './envelope';
import { ApiError, fromDatabaseError } from './errors';
import { errorFields, log } from './log';
import { apiRoutes } from './routes/api';
import { configRoutes } from './routes/config';
import { eventRoutes } from './routes/events';
import { healthRoutes } from './routes/health';
import type { AppEnv } from './types';

export function createApp(): Hono<AppEnv> {
  return new Hono<AppEnv>()
    .route('/', healthRoutes)
    .route('/', configRoutes)
    .route('/', eventRoutes)
    .route('/api', apiRoutes)
    .notFound((c) => failure(c, 404, 'not_found', `No route for ${c.req.method} ${c.req.path}`))
    .onError((error, c) => {
      const known = error instanceof ApiError ? error : fromDatabaseError(error);
      if (known) {
        return failure(c, known.status, known.code, known.message, known.issues);
      }
      log.error('unhandled_error', {
        method: c.req.method,
        path: c.req.path,
        ...errorFields(error),
      });
      return failure(c, 500, 'internal', 'Something went wrong; the Worker logs have the details');
    });
}
