import type { Logger, ResolvedSdkOptions, SdkOptions } from '@damascus/core/server';
import { resolveSdkOptions } from '@damascus/core/server';

export type DamascusOptions = SdkOptions;
export type ResolvedOptions = ResolvedSdkOptions;

/**
 * The checked options, or null when they are wrong. A misconfigured site still
 * serves every page, without tests, rather than failing each request.
 */
export function resolveNextOptions(
  options: DamascusOptions,
  logger?: Logger,
): ResolvedOptions | null {
  const result = resolveSdkOptions(options, {
    DAMASCUS_SITE_KEY: process.env.DAMASCUS_SITE_KEY,
    DAMASCUS_URL: process.env.DAMASCUS_URL,
  });
  if (result.ok) {
    return result.options;
  }
  logger?.warn(
    `check the Damascus options, or DAMASCUS_SITE_KEY and DAMASCUS_URL; pages render without tests.\n${result.error}`,
  );
  return null;
}
