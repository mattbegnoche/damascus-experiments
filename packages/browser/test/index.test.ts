import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ENDPOINT,
  goals,
  manifest,
  marker,
  SITE,
  sendQueued,
  setCookie,
  settle,
  stubNetwork,
  VID,
} from './helpers';

type Damascus = typeof import('../src/index');

/** A fresh copy of the module, as on a new page load. */
async function load(): Promise<Damascus> {
  vi.resetModules();
  return import('../src/index');
}

beforeEach(() => {
  vi.useFakeTimers();
});

describe('init', () => {
  it.each([
    ['no visitor cookie', {}],
    ['a malformed visitor cookie', { dx_vid: 'short' }],
    ['declined consent', { dx_vid: VID, dx_consent: '0' }],
  ])('sends nothing with %s', async (_case, cookies: Record<string, string>) => {
    for (const [name, value] of Object.entries(cookies)) {
      setCookie(name, value);
    }
    const network = stubNetwork();
    const damascus = await load();
    damascus.init({ site: SITE, endpoint: ENDPOINT });
    damascus.convert('signup');
    damascus.scan();
    await settle();
    expect(network.fetch).not.toHaveBeenCalled();
  });

  it('refuses an endpoint that is not an http(s) URL, or no options at all', async () => {
    setCookie('dx_vid', VID);
    const network = stubNetwork();
    const damascus = await load();
    damascus.init({ site: SITE, endpoint: 'javascript:alert(1)' });
    const again = await load();
    expect(() => again.init(undefined as unknown as Parameters<Damascus['init']>[0])).not.toThrow();
    await settle();
    expect(network.fetch).not.toHaveBeenCalled();
  });

  it('starts once, trims the endpoint, and keeps conversions made before it', async () => {
    setCookie('dx_vid', VID);
    document.body.innerHTML = marker('hero', 'b');
    const network = stubNetwork(manifest([goals.code('signup', 'signup')]));
    const damascus = await load();
    damascus.convert('signup');
    damascus.init({ site: SITE, endpoint: `${ENDPOINT}/` });
    damascus.init({ site: SITE, endpoint: ENDPOINT });
    await settle();
    damascus.scan();
    await sendQueued();
    expect(network.fetch.mock.calls.map(([url]) => url)).toEqual([
      `${ENDPOINT}/config/${SITE}`,
      `${ENDPOINT}/e`,
    ]);
    expect(network.events()).toEqual([
      { t: 'x', k: 'hero', b: 'b', p: 1 },
      { t: 'c', g: 'signup' },
    ]);
    damascus.consent(false);
  });

  it('counts exposures for markers added later, and does nothing before init', async () => {
    setCookie('dx_vid', VID);
    const network = stubNetwork();
    const damascus = await load();
    damascus.countExposures();
    damascus.init({ site: SITE, endpoint: ENDPOINT });
    await settle();
    document.body.innerHTML = marker('hero', 'b');
    damascus.countExposures();
    await sendQueued();
    expect(network.events()).toEqual([{ t: 'x', k: 'hero', b: 'b', p: 1 }]);
    damascus.consent(false);
  });
});

describe('consent', () => {
  it('declining deletes the visitor ID and what was sent, and stops tracking', async () => {
    setCookie('dx_vid', VID);
    document.body.innerHTML = `${marker('hero', 'b')}<button data-dx-goal="cta">Go</button>`;
    const network = stubNetwork(manifest([goals.click('cta', undefined, 'every')]));
    const damascus = await load();
    damascus.init({ site: SITE, endpoint: ENDPOINT });
    await settle();
    await sendQueued();
    expect(localStorage.getItem('dx')).not.toBeNull();

    damascus.consent(false);
    document.querySelector('button')?.click();
    damascus.convert('anything');
    await sendQueued();
    expect(document.cookie).toContain('dx_consent=0');
    expect(document.cookie).not.toContain('dx_vid');
    expect(localStorage.getItem('dx')).toBeNull();
    expect(network.events()).toEqual([{ t: 'x', k: 'hero', b: 'b', p: 1 }]);
  });

  it('accepting records the choice for the next page and keeps the visitor ID', async () => {
    setCookie('dx_vid', VID);
    const damascus = await load();
    damascus.consent(true);
    expect(document.cookie).toContain('dx_consent=1');
    expect(document.cookie).toContain(`dx_vid=${VID}`);
  });
});
