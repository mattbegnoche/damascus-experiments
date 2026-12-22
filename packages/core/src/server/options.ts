import { z } from 'zod';
import { idSchema } from '../schema/common';

/** What each SDK takes. Both values are public: they end up in every page anyway. */
export interface SdkOptions {
  /** The site key from Damascus, `site_…`. Defaults to the DAMASCUS_SITE_KEY environment variable. */
  readonly site?: string;
  /** Your Damascus Worker's URL. Defaults to the DAMASCUS_URL environment variable. */
  readonly endpoint?: string;
}

export interface ResolvedSdkOptions {
  readonly site: string;
  readonly endpoint: string;
}

export type SdkEnv = Readonly<Record<string, string | undefined>>;

export type SdkOptionsResult =
  | { readonly ok: true; readonly options: ResolvedSdkOptions }
  | { readonly ok: false; readonly error: string };

const resolvedSchema = z.object({
  site: idSchema('site'),
  endpoint: z
    .url({ protocol: /^https?$/, error: 'Use the http(s) URL of your Damascus Worker' })
    .transform((url) => url.replace(/\/+$/, '')),
});

/**
 * Checks an SDK's options, falling back to DAMASCUS_SITE_KEY and DAMASCUS_URL.
 * Each SDK decides what a bad value means: the Astro integration fails the
 * build, the Next.js proxy logs it and serves pages without tests.
 */
export function resolveSdkOptions(options: SdkOptions, env: SdkEnv): SdkOptionsResult {
  const result = resolvedSchema.safeParse({
    site: options.site ?? env.DAMASCUS_SITE_KEY,
    endpoint: options.endpoint ?? env.DAMASCUS_URL,
  });
  return result.success
    ? { ok: true, options: result.data }
    : { ok: false, error: z.prettifyError(result.error) };
}
