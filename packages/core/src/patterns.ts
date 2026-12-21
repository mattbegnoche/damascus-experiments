/**
 * Shapes shared by the schemas and the runtime code. Kept free of zod so that
 * browser bundles can use them without pulling in the schema library.
 */

/** Public slug for an experiment or a goal, used in markup and in the assignment hash. */
export const KEY_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;

/** Variant key, such as "a" or "b". Control is always "a". */
export const VARIANT_KEY_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;

/** Random, URL-safe, ASCII-only visitor ID, so it hashes the same in every runtime. */
export const VID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
