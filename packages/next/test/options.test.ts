import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveNextOptions } from '../src/options';
import { ENDPOINT, SITE } from './helpers';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('resolveNextOptions', () => {
  it('takes explicit options', () => {
    expect(resolveNextOptions({ site: SITE, endpoint: `${ENDPOINT}/` })).toEqual({
      site: SITE,
      endpoint: ENDPOINT,
    });
  });

  it('falls back to DAMASCUS_SITE_KEY and DAMASCUS_URL', () => {
    vi.stubEnv('DAMASCUS_SITE_KEY', SITE);
    vi.stubEnv('DAMASCUS_URL', 'http://localhost:8787');
    expect(resolveNextOptions({})).toEqual({ site: SITE, endpoint: 'http://localhost:8787' });
  });

  it('reports bad options and turns tests off instead of throwing', () => {
    const logger = { warn: vi.fn() };
    expect(
      resolveNextOptions({ site: 'harborandpine.com', endpoint: ENDPOINT }, logger),
    ).toBeNull();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringMatching(/DAMASCUS_SITE_KEY and DAMASCUS_URL[\s\S]*site/),
    );
  });
});
