import { describe, expect, it, vi } from 'vitest';
import { CONFIG_MODULE_ID, configModule } from '../src/config-module';
import damascus from '../src/index';
import { resolveOptions } from '../src/options';
import { ENDPOINT, SITE } from './helpers';

type Hooks = ReturnType<typeof damascus>['hooks'];
type SetupParams = Parameters<NonNullable<Hooks['astro:config:setup']>>[0];
type DoneParams = Parameters<NonNullable<Hooks['astro:config:done']>>[0];

describe('resolveOptions', () => {
  it('takes explicit options, trimming the endpoint', () => {
    expect(resolveOptions({ site: SITE, endpoint: `${ENDPOINT}/` }, {})).toEqual({
      site: SITE,
      endpoint: ENDPOINT,
    });
  });

  it('falls back to the environment', () => {
    const env = { DAMASCUS_SITE_KEY: SITE, DAMASCUS_URL: 'http://localhost:8787' };
    expect(resolveOptions({}, env)).toEqual({ site: SITE, endpoint: 'http://localhost:8787' });
  });

  it.each([
    [{ site: 'nope', endpoint: ENDPOINT }],
    [{ site: SITE, endpoint: 'ftp://damascus.example' }],
    [{ site: SITE }],
  ])('explains bad options: %j', (options) => {
    expect(() => resolveOptions(options, {})).toThrow(/Damascus: check the damascus\(\) options/);
  });
});

describe('damascus()', () => {
  it('adds the config module, the middleware and the page script', () => {
    const setup = {
      addMiddleware: vi.fn(),
      injectScript: vi.fn(),
      updateConfig: vi.fn(),
    };
    damascus({ site: SITE, endpoint: ENDPOINT }).hooks['astro:config:setup']?.(
      setup as unknown as SetupParams,
    );
    expect(setup.addMiddleware).toHaveBeenCalledWith({
      entrypoint: '@damascus/astro/middleware',
      order: 'pre',
    });
    expect(setup.injectScript).toHaveBeenCalledWith(
      'page',
      `import { start } from '@damascus/astro/client';\nstart({"site":"${SITE}","endpoint":"${ENDPOINT}"});`,
    );
    const [plugin] = setup.updateConfig.mock.calls[0]?.[0].vite.plugins ?? [];
    expect(plugin?.name).toBe('damascus:config');
  });

  it.each([
    ['dev', true],
    ['build', false],
    ['preview', false],
  ] as const)('tells the middleware whether it runs under astro %s', (command, isDev) => {
    const setup = { command, addMiddleware: vi.fn(), injectScript: vi.fn(), updateConfig: vi.fn() };
    damascus({ site: SITE, endpoint: ENDPOINT }).hooks['astro:config:setup']?.(
      setup as unknown as SetupParams,
    );
    const [plugin] = setup.updateConfig.mock.calls[0]?.[0].vite.plugins ?? [];
    expect(plugin?.load(`\0${CONFIG_MODULE_ID}`)).toBe(
      `export default {"site":"${SITE}","endpoint":"${ENDPOINT}","isDev":${isDev}};`,
    );
    expect(setup.injectScript).toHaveBeenCalledWith('page', expect.not.stringContaining('isDev'));
  });

  it('types Astro.locals.damascus', () => {
    const done = { injectTypes: vi.fn() };
    damascus({ site: SITE, endpoint: ENDPOINT }).hooks['astro:config:done']?.(
      done as unknown as DoneParams,
    );
    expect(done.injectTypes).toHaveBeenCalledWith({
      filename: 'locals.d.ts',
      content: expect.stringContaining("damascus?: import('@damascus/astro').DamascusLocals"),
    });
  });

  it('fails the build on bad options', () => {
    const setup = { addMiddleware: vi.fn(), injectScript: vi.fn(), updateConfig: vi.fn() };
    const hook = damascus({ site: 'nope', endpoint: ENDPOINT }).hooks['astro:config:setup'];
    expect(() => hook?.(setup as unknown as SetupParams)).toThrow(/site/);
  });
});

describe('config module', () => {
  it('serves the options as a virtual module', () => {
    const plugin = configModule({ site: SITE, endpoint: ENDPOINT, isDev: false });
    const resolved = plugin.resolveId(CONFIG_MODULE_ID);
    expect(resolved).toBe(`\0${CONFIG_MODULE_ID}`);
    expect(plugin.load(resolved ?? '')).toBe(
      `export default {"site":"${SITE}","endpoint":"${ENDPOINT}","isDev":false};`,
    );
    expect(plugin.resolveId('./other')).toBeUndefined();
    expect(plugin.load('./other')).toBeUndefined();
  });
});
