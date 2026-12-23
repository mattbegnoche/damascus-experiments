import config from 'virtual:damascus/config';
import type { ManifestClient } from '@damascus/core/server';
import { createManifestClient } from '@damascus/core/server';
import { createMiddleware } from './handler';

let client: ManifestClient | undefined;

/** Added by the damascus() integration, ahead of the site's own middleware. */
export const onRequest = createMiddleware(
  () => {
    client ??= createManifestClient(config);
    return client;
  },
  { isDev: config.isDev },
);
