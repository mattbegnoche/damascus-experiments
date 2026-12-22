import { describe, expect, it } from 'vitest';
import { resolveSdkOptions } from '../../src/server/options';

const SITE = 'site_0123456789abcdefghij';
const ENDPOINT = 'https://damascus.example.workers.dev';

describe('resolveSdkOptions', () => {
  it('takes explicit options, trimming slashes from the endpoint', () => {
    expect(resolveSdkOptions({ site: SITE, endpoint: `${ENDPOINT}//` }, {})).toEqual({
      ok: true,
      options: { site: SITE, endpoint: ENDPOINT },
    });
  });

  it('falls back to DAMASCUS_SITE_KEY and DAMASCUS_URL', () => {
    const env = { DAMASCUS_SITE_KEY: SITE, DAMASCUS_URL: 'http://localhost:8787' };
    expect(resolveSdkOptions({}, env)).toEqual({
      ok: true,
      options: { site: SITE, endpoint: 'http://localhost:8787' },
    });
  });

  it('prefers explicit options to the environment', () => {
    const env = { DAMASCUS_SITE_KEY: 'site_zzzzzzzzzzzzzzzzzzzz', DAMASCUS_URL: 'http://other' };
    expect(resolveSdkOptions({ site: SITE, endpoint: ENDPOINT }, env)).toEqual({
      ok: true,
      options: { site: SITE, endpoint: ENDPOINT },
    });
  });

  it.each([
    ['a site that is not a site key', { site: 'harborandpine.com', endpoint: ENDPOINT }],
    ['an endpoint that is not http(s)', { site: SITE, endpoint: 'ftp://damascus.example' }],
    ['no endpoint at all', { site: SITE }],
    ['no site at all', { endpoint: ENDPOINT }],
  ])('explains %s', (_case, options) => {
    const result = resolveSdkOptions(options, {});
    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.error).toMatch(/site|endpoint/);
  });
});
