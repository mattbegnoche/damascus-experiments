import type { ResolvedSdkOptions, SdkEnv, SdkOptions } from '@damascus/core/server';
import { resolveSdkOptions } from '@damascus/core/server';

export type DamascusOptions = SdkOptions;
export type ResolvedOptions = ResolvedSdkOptions;

/** The process environment when there is one; the integration runs in Node. */
function processEnv(): SdkEnv {
  return (globalThis as { process?: { env?: SdkEnv } }).process?.env ?? {};
}

/** A bad value fails the build, so a misconfigured site never ships. */
export function resolveOptions(
  options: DamascusOptions,
  env: SdkEnv = processEnv(),
): ResolvedOptions {
  const result = resolveSdkOptions(options, env);
  if (!result.ok) {
    throw new Error(
      `Damascus: check the damascus() options in astro.config, or DAMASCUS_SITE_KEY and DAMASCUS_URL.\n${result.error}`,
    );
  }
  return result.options;
}
