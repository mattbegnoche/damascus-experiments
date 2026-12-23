import type { ManifestClient } from '@damascus/core/server';
import { consoleLogger, createManifestClient } from '@damascus/core/server';
import { isDevelopment } from './dev';
import type { DamascusProxy } from './handler';
import { createProxy, passThrough } from './handler';
import type { DamascusOptions } from './options';
import { resolveNextOptions } from './options';

export type { DamascusProxy } from './handler';
export type { DamascusOptions } from './options';

/**
 * Picks each visitor's variants before the page renders. In proxy.ts:
 *
 * ```ts
 * export const proxy = damascusProxy();
 * ```
 *
 * The site key and Worker URL default to DAMASCUS_SITE_KEY and DAMASCUS_URL.
 */
export function damascusProxy(options: DamascusOptions = {}): DamascusProxy {
  const resolved = resolveNextOptions(options, consoleLogger);
  if (resolved === null) {
    return async (request) => passThrough(request);
  }
  let client: ManifestClient | undefined;
  return createProxy(
    () => {
      client ??= createManifestClient(resolved);
      return client;
    },
    { isDev: isDevelopment() },
  );
}
