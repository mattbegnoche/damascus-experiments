import { emptyManifest } from '../manifest';
import { idSchema } from '../schema/common';
import type { Manifest } from '../schema/manifest';
import { manifestSchema } from '../schema/manifest';
import type { Logger } from './logger';
import { consoleLogger } from './logger';

export interface ManifestClientOptions {
  /** The site key (site ID). */
  readonly site: string;
  /** The Damascus Worker's URL. */
  readonly endpoint: string;
  readonly fetch?: typeof fetch;
  /** How long a fetched manifest is fresh. Default 30 s. */
  readonly ttlMs?: number;
  /** How long to wait for the Worker. Default 1.5 s. */
  readonly timeoutMs?: number;
  /** How long to wait after a failure before trying again. Default 5 s. */
  readonly retryMs?: number;
  readonly now?: () => number;
  readonly logger?: Logger;
}

export interface ManifestClient {
  /** The current manifest. Never rejects: on trouble it serves the last good copy, or one with no tests. */
  get(): Promise<Manifest>;
}

const DEFAULT_TTL_MS = 30_000;
const DEFAULT_TIMEOUT_MS = 1_500;
const DEFAULT_RETRY_MS = 5_000;

function configUrl(site: string, endpoint: string): string {
  if (!idSchema('site').safeParse(site).success) {
    throw new Error(
      `Damascus: "${site}" is not a site key; it looks like site_ followed by letters and digits`,
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new Error(`Damascus: the endpoint "${endpoint}" is not a URL`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Damascus: the endpoint must be an http or https URL, got "${endpoint}"`);
  }
  return `${parsed.href.replace(/\/+$/, '')}/config/${encodeURIComponent(site)}`;
}

/**
 * Fetches a site's manifest from the Worker and keeps it in memory. Once the
 * copy is older than the TTL, the next request waits for a fresh one, at most
 * the timeout. It doesn't refresh in the background: serverless platforms
 * freeze a function as soon as it responds, so a background refresh never
 * finishes there, and a running instance would keep its first copy for good.
 * A slow or broken Worker never breaks the site: it serves the last good copy,
 * or one with no tests, so everyone sees control.
 */
export function createManifestClient(options: ManifestClientOptions): ManifestClient {
  const url = configUrl(options.site, options.endpoint);
  const fetchImpl = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const logger = options.logger ?? consoleLogger;
  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
  const retryMs = options.retryMs ?? DEFAULT_RETRY_MS;
  const fallback = emptyManifest(options.site);
  let cached: { readonly manifest: Manifest; readonly fetchedAt: number } | null = null;
  let failedAt: number | null = null;
  let inflight: Promise<void> | null = null;

  async function load(): Promise<void> {
    try {
      const response = await fetchImpl(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`GET ${url} answered ${response.status}`);
      }
      const parsed = manifestSchema.safeParse(await response.json());
      if (!parsed.success || parsed.data.site !== options.site) {
        throw new Error(`GET ${url} sent a manifest this SDK can't read`, { cause: parsed.error });
      }
      cached = { manifest: parsed.data, fetchedAt: now() };
      failedAt = null;
    } catch (error) {
      failedAt = now();
      logger.warn('Could not load the manifest; serving the last good copy, or control', error);
    }
  }

  function refresh(): Promise<void> {
    inflight ??= load().finally(() => {
      inflight = null;
    });
    return inflight;
  }

  return {
    async get(): Promise<Manifest> {
      const at = now();
      if (cached && at - cached.fetchedAt < ttlMs) {
        return cached.manifest;
      }
      const isRetryDue = failedAt === null || at - failedAt >= retryMs;
      if (isRetryDue) {
        await refresh();
      }
      return cached?.manifest ?? fallback;
    },
  };
}
