import type { Device, EventBatch } from '@damascus/core';
import { eventBatchSchema, MAX_BATCH_BYTES } from '@damascus/core/schema';
import { isBot, parseUserAgent } from '@damascus/core/server';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { goalDayStatements, utcDay } from '../db/goal-days';
import type { Intent } from '../events/plan';
import { isAllowedOrigin, mayBeStale, planEvents, tallyConversions } from '../events/plan';
import { intentStatement } from '../events/statements';
import { log } from '../log';
import { getSnapshot, reloadSnapshot } from '../manifest-store';
import { clientIp } from '../rate-limit';
import type { SiteSnapshot } from '../snapshot';
import type { AppEnv } from '../types';

function parseBatch(text: string): EventBatch | null {
  try {
    const result = eventBatchSchema.safeParse(JSON.parse(text));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function recordAnalytics(
  dataset: AnalyticsEngineDataset | undefined,
  batch: EventBatch,
  device: Device,
  intents: readonly Intent[],
): void {
  if (!dataset) {
    return;
  }
  try {
    for (const intent of intents) {
      dataset.writeDataPoint({
        indexes: [batch.s],
        blobs:
          intent.kind === 'exposure'
            ? ['exposure', intent.experimentKey, intent.variant, device, batch.u ?? '']
            : ['conversion', intent.goalKey, '', device, batch.u ?? ''],
        doubles: [intent.kind === 'conversion' ? intent.value : 1],
      });
    }
  } catch (error) {
    log.warn('analytics_write_failed', { error: String(error) });
  }
}

/**
 * Plans a batch, checking D1 first when the cached snapshot looks older than
 * the page that sent it. The browser won't send an exposure twice, so one
 * dropped against a stale cache would be lost for good.
 */
async function planBatch(env: Env, snapshot: SiteSnapshot, batch: EventBatch): Promise<Intent[]> {
  if (!mayBeStale(snapshot, batch)) {
    return planEvents(snapshot, batch);
  }
  const fresh = await reloadSnapshot(env, batch.s);
  return planEvents(fresh ?? snapshot, batch);
}

/**
 * `POST /e`: exposures and conversions from the browser, sent with fetch
 * keepalive as text/plain JSON. Bots and unknown sites get a quiet 204.
 */
export const eventRoutes = new Hono<AppEnv>()
  .use(
    '/e',
    cors({ origin: '*', allowMethods: ['POST'], allowHeaders: ['content-type'], maxAge: 86_400 }),
  )
  .post(
    '/e',
    bodyLimit({ maxSize: MAX_BATCH_BYTES, onError: (c) => c.body(null, 413) }),
    async (c) => {
      // Keyed on the address alone: a key that included the site would let a client rotate
      // made-up site IDs for a fresh budget, each costing a KV read and a D1 query.
      const limiter = c.env.PUBLIC_LIMITER;
      if (limiter && !(await limiter.limit({ key: `events:${clientIp(c)}` })).success) {
        return c.body(null, 429);
      }
      const batch = parseBatch(await c.req.text());
      if (!batch) {
        return c.body(null, 400);
      }
      const snapshot = await getSnapshot(c.env, batch.s);
      if (!snapshot) {
        log.info('events_dropped', { reason: 'unknown_site', site: batch.s });
        return c.body(null, 204);
      }
      const userAgent = c.req.header('user-agent');
      if (snapshot.manifest.settings.excludeBots && isBot(userAgent)) {
        log.info('events_dropped', { reason: 'bot', site: batch.s });
        return c.body(null, 204);
      }
      const origin = c.req.header('origin');
      if (!isAllowedOrigin(origin, snapshot.domain)) {
        log.warn('events_rejected', { reason: 'origin', site: batch.s, origin: origin ?? null });
        return c.body(null, 403);
      }
      const intents = await planBatch(c.env, snapshot, batch);
      // The browser runtime leaves the device out: the beacon's own user agent says it.
      const device = batch.d ?? parseUserAgent(userAgent).device;
      const visit = { vid: batch.v, device, now: new Date().toISOString() };
      const statements = [
        ...intents.map((intent) => intentStatement(c.env.DB, intent, visit)),
        ...goalDayStatements(c.env.DB, tallyConversions(snapshot, batch), utcDay(visit.now)),
      ];
      if (statements.length > 0) {
        await c.env.DB.batch(statements);
      }
      recordAnalytics(c.env.EVENTS, batch, device, intents);
      return c.body(null, 204);
    },
  );
