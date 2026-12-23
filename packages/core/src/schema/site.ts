import { z } from 'zod';
import { DEFAULT_SITE_SETTINGS } from '../constants';
import { hasSomeField, idSchema, nameSchema } from './common';

export const PLATFORMS = ['astro', 'next', 'webflow', 'other'] as const;
export type Platform = (typeof PLATFORMS)[number];

/**
 * Where visitors must accept cookies before they join a test: nowhere, in the
 * EU, EEA, UK and Switzerland, or everywhere.
 */
export const CONSENT_MODES = ['none', 'eu', 'all'] as const;
export type ConsentMode = (typeof CONSENT_MODES)[number];

const DOMAIN_PATTERN =
  /^(?=.{1,253}$)(?:localhost|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})$/;

export const domainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(DOMAIN_PATTERN, 'Use a bare domain such as example.com, with no https:// or path');

const settingsFields = {
  consent: z.enum(CONSENT_MODES),
  /** Treat a Global Privacy Control signal as no consent. */
  gpc: z.boolean(),
  /** Keep known bots and crawlers out of tests. */
  excludeBots: z.boolean(),
};

export const siteSettingsSchema = z.object({
  consent: settingsFields.consent.default('eu'),
  gpc: settingsFields.gpc.default(true),
  excludeBots: settingsFields.excludeBots.default(true),
});

export type SiteSettings = z.infer<typeof siteSettingsSchema>;

export { DEFAULT_SITE_SETTINGS };

export const workspaceInputSchema = z.strictObject({ name: nameSchema });

export const siteInputSchema = z.strictObject({
  workspaceId: idSchema('workspace'),
  name: nameSchema,
  domain: domainSchema,
  platform: z.enum(PLATFORMS),
  settings: siteSettingsSchema.default(DEFAULT_SITE_SETTINGS),
});

/** The platform is fixed when a site is created (Plan 09). */
export const siteUpdateSchema = z
  .strictObject({
    name: nameSchema.optional(),
    domain: domainSchema.optional(),
    settings: z.strictObject(settingsFields).partial().optional(),
  })
  .refine(hasSomeField, 'Change at least one field');

export type WorkspaceInput = z.infer<typeof workspaceInputSchema>;
export type SiteInput = z.infer<typeof siteInputSchema>;
export type SiteUpdate = z.infer<typeof siteUpdateSchema>;
