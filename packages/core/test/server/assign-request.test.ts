import { describe, expect, it } from 'vitest';
import { pickVariant } from '../../src/assign';
import type { Manifest, ManifestExperiment } from '../../src/schema/manifest';
import { assignForRequest } from '../../src/server/assign-request';

const SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const VID = 'Vb3kq9ZrT2xLmN8pQwE4sA';

const experiment = (overrides: Partial<ManifestExperiment> = {}): ManifestExperiment => ({
  key: 'homepage-aa',
  status: 'running',
  page: { match: 'exact', path: '/', ignoreQuery: true },
  traffic: 100,
  variants: [
    { key: 'a', weight: 50 },
    { key: 'b', weight: 50 },
  ],
  period: 1,
  ...overrides,
});

const manifest = (
  experiments: ManifestExperiment[],
  settings: Partial<Manifest['settings']> = {},
): Manifest => ({
  v: 1,
  site: 'site_abcdefghijklmnopqrst',
  rev: 1,
  settings: { consent: 'eu', gpc: true, excludeBots: true, ...settings },
  experiments,
  goals: [],
});

const request = (url: string, headers: Record<string, string> = {}) => ({
  url,
  headers: new Headers({ 'user-agent': SAFARI, 'cf-ipcountry': 'US', ...headers }),
});

describe('assignForRequest', () => {
  it('does nothing on a page without tests', () => {
    const decision = assignForRequest(
      manifest([experiment()]),
      request('https://example.com/works'),
    );
    expect(decision).toMatchObject({ assignments: {}, setCookie: null, headers: {} });
  });

  it('gives a new visitor an ID, a counted variant and response headers', () => {
    const decision = assignForRequest(manifest([experiment()]), request('https://example.com/'));
    expect(decision.vid).toMatch(/^[0-9A-Za-z]{22}$/);
    expect(decision.setCookie).toContain(`dx_vid=${decision.vid}`);
    expect(decision.setCookie).toContain('Secure');
    const assignment = decision.assignments['homepage-aa'];
    expect(assignment).toMatchObject({ period: 1, counted: true, forced: false });
    expect(['a', 'b']).toContain(assignment?.variant);
    expect(decision.headers['x-dx-variants']).toBe(`homepage-aa=${assignment?.variant}`);
  });

  it('keeps a returning visitor on the same variant', () => {
    const exp = experiment();
    const decision = assignForRequest(
      manifest([exp]),
      request('https://example.com/', { cookie: `dx_vid=${VID}` }),
    );
    expect(decision.vid).toBe(VID);
    expect(decision.assignments['homepage-aa']?.variant).toBe(pickVariant(exp, VID));
  });

  it('shows a forced variant without counting it', () => {
    const decision = assignForRequest(
      manifest([experiment()]),
      request('https://example.com/?dx_force=homepage-aa:b', { cookie: `dx_vid=${VID}` }),
    );
    expect(decision.assignments['homepage-aa']).toEqual({
      variant: 'b',
      period: 1,
      counted: false,
      forced: true,
    });
  });

  it('ignores a forced variant the test does not have', () => {
    const decision = assignForRequest(
      manifest([experiment()]),
      request('https://example.com/?dx_force=homepage-aa:z', { cookie: `dx_vid=${VID}` }),
    );
    expect(decision.assignments['homepage-aa']?.forced).toBe(false);
  });

  it('shows control in a paused test and the winner in a decided one, counting neither', () => {
    const decision = assignForRequest(
      manifest([
        experiment({ key: 'paused', status: 'paused' }),
        experiment({ key: 'decided', status: 'completed', winner: 'b' }),
      ]),
      request('https://example.com/', { cookie: `dx_vid=${VID}` }),
    );
    expect(decision.assignments.paused).toMatchObject({ variant: 'a', counted: false });
    expect(decision.assignments.decided).toMatchObject({ variant: 'b', counted: false });
  });

  it('shows control, sets no cookie and counts nothing when consent is required', () => {
    const decision = assignForRequest(
      manifest([experiment()]),
      request('https://example.com/', { 'cf-ipcountry': 'DE' }),
    );
    expect(decision).toMatchObject({
      vid: null,
      setCookie: null,
      consent: { allowed: false, reason: 'required' },
    });
    expect(decision.assignments['homepage-aa']).toMatchObject({ variant: 'a', counted: false });
    expect(decision.headers['x-dx-variants']).toBe('homepage-aa=a');
  });

  it('removes an existing visitor ID when the visitor has not consented', () => {
    const decision = assignForRequest(
      manifest([experiment()]),
      request('https://example.com/', { cookie: `dx_vid=${VID}; dx_consent=0` }),
    );
    expect(decision.vid).toBeNull();
    expect(decision.setCookie).toBe('dx_vid=; Path=/; Max-Age=0; SameSite=Lax; Secure');
  });

  it('prefers geo data from the framework adapter over request headers', () => {
    const decision = assignForRequest(manifest([experiment()]), {
      ...request('https://example.com/', { 'cf-ipcountry': 'DE' }),
      geo: { country: 'US' },
    });
    expect(decision.consent.allowed).toBe(true);
  });

  it('keeps bots out of the test', () => {
    const decision = assignForRequest(
      manifest([experiment()]),
      request('https://example.com/', { 'user-agent': GOOGLEBOT, cookie: `dx_vid=${VID}` }),
    );
    expect(decision).toMatchObject({ isBot: true, vid: null, setCookie: null });
    expect(decision.assignments['homepage-aa']).toMatchObject({ variant: 'a', counted: false });
  });

  it('lets bots in when the site turned bot exclusion off', () => {
    const decision = assignForRequest(
      manifest([experiment()], { excludeBots: false }),
      request('https://example.com/', { 'user-agent': GOOGLEBOT }),
    );
    expect(decision.isBot).toBe(false);
    expect(decision.assignments['homepage-aa']?.counted).toBe(true);
  });

  it('shows control to visitors outside the traffic share, but still sets the cookie', () => {
    const decision = assignForRequest(
      manifest([experiment({ traffic: 0 })]),
      request('https://example.com/'),
    );
    expect(decision.assignments['homepage-aa']).toMatchObject({ variant: 'a', counted: false });
    expect(decision.setCookie).not.toBeNull();
  });

  it('shows control to visitors outside the audience', () => {
    const exp = experiment({
      audience: { match: 'all', rules: [{ field: 'device', op: 'is', value: 'mobile' }] },
    });
    const decision = assignForRequest(manifest([exp]), request('https://example.com/'));
    expect(decision.assignments['homepage-aa']).toMatchObject({ variant: 'a', counted: false });
  });

  it('runs on plain-HTTP localhost in development without a Secure cookie', () => {
    const decision = assignForRequest(manifest([experiment()]), {
      url: new URL('http://localhost:4321/'),
      headers: new Headers({ 'user-agent': SAFARI }),
      isDev: true,
    });
    expect(decision.consent.allowed).toBe(true);
    expect(decision.setCookie).not.toContain('Secure');
  });

  it('asks for consent when the country is unknown outside development, even on localhost', () => {
    // Behind a reverse proxy the app can see any host, localhost included.
    const decision = assignForRequest(manifest([experiment()]), {
      url: new URL('http://127.0.0.1:4321/'),
      headers: new Headers({ 'user-agent': SAFARI }),
    });
    expect(decision.consent).toEqual({ allowed: false, reason: 'required' });
    expect(decision.setCookie).toBeNull();
    expect(decision.assignments['homepage-aa']).toMatchObject({ variant: 'a', counted: false });
  });
});
