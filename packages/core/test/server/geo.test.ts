import { describe, expect, it } from 'vitest';
import { geoFromHeaders, mergeGeo, normalizeCountry } from '../../src/server/geo';

const encode = (value: unknown): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))));

describe('normalizeCountry', () => {
  it('uppercases two-letter codes and drops unknown ones', () => {
    expect(normalizeCountry('de')).toBe('DE');
    expect(normalizeCountry('EU')).toBe('EU');
    expect(normalizeCountry('XX')).toBeUndefined();
    expect(normalizeCountry('T1')).toBeUndefined();
    expect(normalizeCountry('mock')).toBeUndefined();
    expect(normalizeCountry(undefined)).toBeUndefined();
  });
});

describe('geoFromHeaders', () => {
  it('reads Cloudflare headers', () => {
    const headers = new Headers({
      'cf-ipcountry': 'de',
      'cf-region-code': 'BE',
      'cf-timezone': 'Europe/Berlin',
    });
    expect(geoFromHeaders(headers)).toEqual({
      country: 'DE',
      region: 'BE',
      timezone: 'Europe/Berlin',
    });
  });

  it('reads Vercel headers', () => {
    const headers = new Headers({
      'x-vercel-ip-country': 'US',
      'x-vercel-ip-country-region': 'NY',
      'x-vercel-ip-timezone': 'America/New_York',
    });
    expect(geoFromHeaders(headers)).toEqual({
      country: 'US',
      region: 'NY',
      timezone: 'America/New_York',
    });
  });

  it("reads Netlify's base64 geo header, including non-ASCII city names", () => {
    const headers = new Headers({
      'x-nf-geo': encode({
        city: 'Zürich',
        country: { code: 'CH', name: 'Switzerland' },
        subdivision: { code: 'ZH', name: 'Zürich' },
        timezone: 'Europe/Zurich',
      }),
    });
    expect(geoFromHeaders(headers)).toEqual({
      country: 'CH',
      region: 'ZH',
      timezone: 'Europe/Zurich',
    });
  });

  it('ignores a malformed Netlify header', () => {
    expect(geoFromHeaders(new Headers({ 'x-nf-geo': '%%%not-base64' }))).toEqual({});
    expect(geoFromHeaders(new Headers({ 'x-nf-geo': encode('just a string') }))).toEqual({});
  });

  it('returns nothing when no host sends geo headers', () => {
    expect(geoFromHeaders(new Headers())).toEqual({});
  });
});

describe('mergeGeo', () => {
  it('prefers what the framework adapter knows over request headers', () => {
    expect(mergeGeo({ country: 'DE', timezone: 'Europe/Berlin' }, { country: 'us' })).toEqual({
      country: 'US',
      timezone: 'Europe/Berlin',
    });
  });

  it('keeps header values the adapter does not have', () => {
    expect(mergeGeo({ country: 'DE' }, { country: undefined, region: 'BY' })).toEqual({
      country: 'DE',
      region: 'BY',
    });
  });
});
