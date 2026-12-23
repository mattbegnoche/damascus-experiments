// @vitest-environment jsdom
import { init, scan } from '@damascus/browser';
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DamascusRuntime } from '../src/runtime';
import { ENDPOINT, SITE } from './helpers';

const usePathname = vi.hoisted(() => vi.fn(() => '/'));
vi.mock('next/navigation', () => ({ usePathname }));
vi.mock('@damascus/browser', () => ({ init: vi.fn(), scan: vi.fn() }));

let root: Root;

function show(pathname: string): void {
  usePathname.mockReturnValue(pathname);
  act(() =>
    root.render(
      <StrictMode>
        <DamascusRuntime site={SITE} endpoint={ENDPOINT} />
      </StrictMode>,
    ),
  );
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(() => {
  act(() => root.unmount());
  vi.clearAllMocks();
});

describe('<DamascusRuntime>', () => {
  it('starts the browser runtime once, which counts the first page itself', () => {
    show('/');
    expect(init).toHaveBeenCalledTimes(1);
    expect(init).toHaveBeenCalledWith({ site: SITE, endpoint: ENDPOINT });
    expect(scan).not.toHaveBeenCalled();
    expect(document.body.textContent).toBe('');
  });

  it('counts each page the router shows after that, once', () => {
    show('/');
    show('/pricing');
    show('/pricing');
    show('/');
    expect(init).toHaveBeenCalledTimes(1);
    expect(scan).toHaveBeenCalledTimes(2);
  });
});
