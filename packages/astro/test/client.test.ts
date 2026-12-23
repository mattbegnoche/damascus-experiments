import { afterEach, describe, expect, it, vi } from 'vitest';
import { ENDPOINT, SITE } from './helpers';

const browser = vi.hoisted(() => ({
  init: vi.fn(),
  scan: vi.fn(),
  convert: vi.fn(),
  consent: vi.fn(),
}));
vi.mock('@damascus/browser', () => browser);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('start', () => {
  it('starts the runtime and counts each client-side navigation once', async () => {
    const document = new EventTarget();
    vi.stubGlobal('document', document);
    const { start } = await import('../src/client');
    start({ site: SITE, endpoint: ENDPOINT });
    start({ site: SITE, endpoint: ENDPOINT });
    document.dispatchEvent(new Event('astro:after-swap'));
    expect(browser.init).toHaveBeenCalledWith({ site: SITE, endpoint: ENDPOINT });
    expect(browser.scan).toHaveBeenCalledOnce();
  });
});
