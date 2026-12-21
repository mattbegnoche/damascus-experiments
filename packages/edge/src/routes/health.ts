import { Hono } from 'hono';
import { success } from '../envelope';
import type { AppEnv } from '../types';
import { VERSION } from '../version';

export const healthRoutes = new Hono<AppEnv>().get('/health', (c) =>
  success(c, { version: VERSION }),
);
