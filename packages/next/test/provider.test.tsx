import type { ReactElement } from 'react';
import { Children, isValidElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DamascusProvider } from '../src/provider';
import { DamascusRuntime } from '../src/runtime';
import { ENDPOINT, SITE } from './helpers';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('@damascus/browser', () => ({ init: vi.fn(), scan: vi.fn() }));

/** The provider's output, one level down: the page, then the runtime when it starts. */
function rendered(element: ReactElement): ReadonlyArray<unknown> {
  const tree = DamascusProvider(element.props as Parameters<typeof DamascusProvider>[0]);
  return isValidElement<{ children?: unknown }>(tree)
    ? Children.toArray(tree.props.children as ReactElement[])
    : [];
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('<DamascusProvider>', () => {
  it('renders the page and starts the runtime with the checked options', () => {
    const [page, runtime] = rendered(
      <DamascusProvider site={SITE} endpoint={`${ENDPOINT}/`}>
        <main>page</main>
      </DamascusProvider>,
    );
    expect(page).toMatchObject({ type: 'main' });
    expect(runtime).toMatchObject({
      type: DamascusRuntime,
      props: { site: SITE, endpoint: ENDPOINT },
    });
  });

  it('falls back to DAMASCUS_SITE_KEY and DAMASCUS_URL', () => {
    vi.stubEnv('DAMASCUS_SITE_KEY', SITE);
    vi.stubEnv('DAMASCUS_URL', ENDPOINT);
    const [, runtime] = rendered(<DamascusProvider>page</DamascusProvider>);
    expect(runtime).toMatchObject({ props: { site: SITE, endpoint: ENDPOINT } });
  });

  it('renders the page without the runtime when the options are wrong, explaining in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubEnv('NODE_ENV', 'development');
    const parts = rendered(<DamascusProvider site="harborandpine.com">page</DamascusProvider>);
    expect(parts).toEqual(['page']);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('DAMASCUS_SITE_KEY'), '');
  });
});
