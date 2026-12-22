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

/** The visitor ID cookie, set by the site's own server and readable by the browser runtime. */
export const VID_COOKIE = 'dx_vid';
/** "1" when the visitor accepted tracking, "0" when they declined. */
export const CONSENT_COOKIE = 'dx_consent';
/** One year. Set by the site's own server, so Safari keeps it that long (Plan 18). */
export const VID_MAX_AGE_SECONDS = 31_536_000;

/** Limits on one `POST /e` batch. */
export const MAX_EVENTS = 25;
export const MAX_BATCH_BYTES = 8 * 1024;
/** The longest page path an event batch may carry. */
export const MAX_EVENT_PATH_LENGTH = 512;
/** The largest value a goal or a conversion may carry. */
export const MAX_CONVERSION_VALUE = 1_000_000_000;
/**
 * The most tests and goals one manifest carries. SDKs reject a bigger
 * manifest, so the Worker refuses launches and new goals past these.
 */
export const MAX_MANIFEST_EXPERIMENTS = 100;
export const MAX_MANIFEST_GOALS = 200;
