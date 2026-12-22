import { describe, expect, it } from 'vitest';
import type { ConsentInput } from '../../src/server/consent';
import { decideConsent } from '../../src/server/consent';

const input = (overrides: Partial<ConsentInput>): ConsentInput => ({
  settings: { consent: 'eu', gpc: true, excludeBots: true },
  country: 'US',
  isDev: false,
  cookie: undefined,
  gpc: false,
  ...overrides,
});

describe('decideConsent', () => {
  it('needs no consent outside the EU in "eu" mode', () => {
    expect(decideConsent(input({}))).toEqual({ allowed: true, reason: 'not_required' });
  });

  it.each(['DE', 'FR', 'GB', 'CH', 'NO', 'IS', 'LI', 'EU'])('requires consent in %s', (country) => {
    expect(decideConsent(input({ country }))).toEqual({ allowed: false, reason: 'required' });
  });

  it('requires consent when the country is unknown, except in development', () => {
    expect(decideConsent(input({ country: null })).allowed).toBe(false);
    expect(decideConsent(input({ country: null, isDev: true })).allowed).toBe(true);
    expect(decideConsent(input({ country: 'DE', isDev: true })).allowed).toBe(false);
  });

  it('never requires consent in "none" mode and always does in "all" mode', () => {
    const none = { consent: 'none', gpc: true, excludeBots: true } as const;
    const all = { consent: 'all', gpc: true, excludeBots: true } as const;
    expect(decideConsent(input({ settings: none, country: 'DE' })).allowed).toBe(true);
    expect(decideConsent(input({ settings: all, country: 'US' })).allowed).toBe(false);
  });

  it('follows the dx_consent cookie either way', () => {
    expect(decideConsent(input({ country: 'DE', cookie: '1' }))).toEqual({
      allowed: true,
      reason: 'accepted',
    });
    expect(decideConsent(input({ country: 'US', cookie: '0' }))).toEqual({
      allowed: false,
      reason: 'declined',
    });
  });

  it('treats Global Privacy Control as no consent, unless the site turned that off', () => {
    expect(decideConsent(input({ gpc: true, cookie: '1' }))).toEqual({
      allowed: false,
      reason: 'gpc',
    });
    const ignoreGpc = { consent: 'eu', gpc: false, excludeBots: true } as const;
    expect(decideConsent(input({ settings: ignoreGpc, gpc: true })).allowed).toBe(true);
  });
});
