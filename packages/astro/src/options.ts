import { idSchema } from '@damascus/core/schema';
import { z } from 'zod';

export interface DamascusOptions {
  /** The site key from Damascus, `site_…`. Defaults to the DAMASCUS_SITE_KEY environment variable. */
  readonly site?: string;
  /** Your Damascus Worker's URL. Defaults to the DAMASCUS_URL environment variable. */
  readonly endpoint?: string;
}

export interface ResolvedOptions {
  readonly site: string;
  readonly endpoint: string;
}

type Env = Readonly<Record<string, string | undefined>>;

const resolvedSchema = z.object({
  site: idSchema('site'),
  endpoint: z
    .url({ protocol: /^https?$/, error: 'Use the http(s) URL of your Damascus Worker' })
    .transform((url) => url.replace(/\/+$/, '')),
});

/** The process environment when there is one; the integration runs in Node. */
function processEnv(): Env {
  return (globalThis as { process?: { env?: Env } }).process?.env ?? {};
}

/** Both values are public: the site key and Worker URL end up in every page anyway. */
export function resolveOptions(options: DamascusOptions, env: Env = processEnv()): ResolvedOptions {
  const result = resolvedSchema.safeParse({
    site: options.site ?? env.DAMASCUS_SITE_KEY,
    endpoint: options.endpoint ?? env.DAMASCUS_URL,
  });
  if (!result.success) {
    throw new Error(
      `Damascus: check the damascus() options in astro.config, or DAMASCUS_SITE_KEY and DAMASCUS_URL.\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
