import { describe, expect, it } from 'vitest';
import type { RequestContextInput } from '../../src/server/request-context';
import { requestContext } from '../../src/server/request-context';

const input = (overrides: Partial<RequestContextInput> = {}): RequestContextInput => ({
  url: new URL(
    'https://example.com/pricing?utm_source=news&utm_medium=email&utm_campaign=Spring&ref=x',
  ),
  headers: new Headers({
    'user-agent':
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
    'accept-language': 'de-CH,de;q=0.9,en;q=0.8',
  }),
  geo: { country: 'CH', region: 'ZH', timezone: 'Europe/Zurich' },
  now: new Date('2026-12-21T15:30:00Z'),
  isReturning: false,
  ...overrides,
});

describe('requestContext', () => {
  it('reads the URL, campaign tags, device and location', () => {
    expect(requestContext(input())).toMatchObject({
      url: 'https://example.com/pricing?utm_source=news&utm_medium=email&utm_campaign=Spring&ref=x',
      path: '/pricing',
      query: { utm_source: 'news', utm_medium: 'email', utm_campaign: 'Spring', ref: 'x' },
      utm_source: 'news',
      utm_medium: 'email',
      utm_campaign: 'Spring',
      traffic_source: 'email',
      device: 'mobile',
      browser: 'safari',
      os: 'ios',
      language: 'de',
      country: 'CH',
      region: 'ZH',
      visitor_type: 'new',
    });
  });

  it("uses the visitor's own time zone for the hour and weekday", () => {
    const ctx = requestContext(input({ geo: { timezone: 'America/New_York' } }));
    expect(ctx.hour).toBe(10);
    expect(ctx.weekday).toBe(1);
  });

  it('falls back to UTC for a missing or unknown time zone', () => {
    expect(requestContext(input({ geo: {} })).hour).toBe(15);
    expect(requestContext(input({ geo: { timezone: 'Mars/Olympus_Mons' } })).hour).toBe(15);
  });

  it('marks returning visitors', () => {
    expect(requestContext(input({ isReturning: true })).visitor_type).toBe('returning');
  });

  it.each([
    ['https://example.com/', undefined, 'direct'],
    ['https://example.com/', 'https://www.google.com/', 'search'],
    ['https://example.com/', 'https://duckduckgo.com/', 'search'],
    ['https://example.com/', 'https://t.co/abc', 'social'],
    ['https://example.com/', 'https://www.linkedin.com/feed/', 'social'],
    ['https://example.com/', 'https://blog.example.org/post', 'referral'],
    ['https://example.com/?gclid=abc', 'https://www.google.com/', 'paid'],
    ['https://example.com/?utm_medium=cpc', undefined, 'paid'],
    ['https://example.com/?utm_medium=social', undefined, 'social'],
    ['https://example.com/about', 'https://example.com/', undefined],
  ])('classifies %s from %s as %s', (url, referrer, expected) => {
    const headers = new Headers(referrer ? { referer: referrer } : {});
    expect(requestContext(input({ url: new URL(url), headers })).traffic_source).toBe(expected);
  });

  it('keeps the referrer and Google Ads click ID', () => {
    const ctx = requestContext(
      input({
        url: new URL('https://example.com/?gclid=abc'),
        headers: new Headers({ referer: 'https://www.google.com/' }),
      }),
    );
    expect(ctx.referrer).toBe('https://www.google.com/');
    expect(ctx.gclid).toBe('abc');
  });

  it('leaves the language out when the browser sends none', () => {
    expect(requestContext(input({ headers: new Headers() })).language).toBeUndefined();
  });
});
