import type { SiteSettings } from './schema/site';

/**
 * Values shared by the schemas and the runtime code. Kept free of zod so that
 * browser bundles can use them without pulling in the schema library.
 */

/** Control is always the first variant, and its key is always "a". */
export const CONTROL_KEY = 'a';

/** The manifest format version the SDKs understand. */
export const MANIFEST_VERSION = 1;

/** Plan 09's defaults: consent required in the EU, GPC honored, bots excluded. */
export const DEFAULT_SITE_SETTINGS: SiteSettings = { consent: 'eu', gpc: true, excludeBots: true };
