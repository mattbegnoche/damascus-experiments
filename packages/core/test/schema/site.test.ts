import { describe, expect, it } from 'vitest';
import {
  siteInputSchema,
  siteSettingsSchema,
  siteUpdateSchema,
  workspaceInputSchema,
} from '../../src/schema/site';

const validSite = {
  workspaceId: 'ws_abcdefghijklmnopqrst',
  name: 'Portfolio',
  domain: 'mattbegnoche.example',
  platform: 'astro',
};

describe('siteInputSchema', () => {
  it('accepts a site and fills in privacy defaults', () => {
    const site = siteInputSchema.parse(validSite);
    expect(site.settings).toEqual({ consent: 'eu', gpc: true, excludeBots: true });
  });

  it.each(['example.com', 'www.example.co.uk', 'localhost', 'EXAMPLE.com'])(
    'accepts %s',
    (domain) => {
      expect(siteInputSchema.safeParse({ ...validSite, domain }).success).toBe(true);
    },
  );

  it('lowercases the domain', () => {
    expect(siteInputSchema.parse({ ...validSite, domain: 'Example.COM' }).domain).toBe(
      'example.com',
    );
  });

  it.each(['https://example.com', 'example.com/path', 'example', '-bad.com', 'exa mple.com', ''])(
    'rejects %s',
    (domain) => {
      expect(siteInputSchema.safeParse({ ...validSite, domain }).success).toBe(false);
    },
  );

  it('rejects an unknown platform and unknown fields', () => {
    expect(siteInputSchema.safeParse({ ...validSite, platform: 'wix' }).success).toBe(false);
    expect(siteInputSchema.safeParse({ ...validSite, extra: true }).success).toBe(false);
  });

  it('rejects a malformed workspace ID', () => {
    expect(
      siteInputSchema.safeParse({ ...validSite, workspaceId: 'site_abcdefghijklmnop' }).success,
    ).toBe(false);
  });
});

describe('siteUpdateSchema', () => {
  it('accepts a partial settings change without filling in defaults', () => {
    expect(siteUpdateSchema.parse({ settings: { consent: 'none' } })).toEqual({
      settings: { consent: 'none' },
    });
  });

  it('does not allow the platform to change', () => {
    expect(siteUpdateSchema.safeParse({ platform: 'next' }).success).toBe(false);
  });

  it('needs at least one field', () => {
    expect(siteUpdateSchema.safeParse({}).success).toBe(false);
  });
});

describe('siteSettingsSchema', () => {
  it('only knows three consent modes', () => {
    expect(siteSettingsSchema.safeParse({ consent: 'us' }).success).toBe(false);
  });
});

describe('workspaceInputSchema', () => {
  it('trims the name and rejects a blank one', () => {
    expect(workspaceInputSchema.parse({ name: '  Personal  ' })).toEqual({ name: 'Personal' });
    expect(workspaceInputSchema.safeParse({ name: '   ' }).success).toBe(false);
  });
});
