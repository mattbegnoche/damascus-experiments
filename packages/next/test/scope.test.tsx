// @vitest-environment jsdom
import { countExposures } from '@damascus/browser';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExperimentScope, useVariant } from '../src/scope';

vi.mock('@damascus/browser', () => ({ countExposures: vi.fn() }));

function ShowVariant({ id }: { readonly id: string }): ReactNode {
  return `${id}=${useVariant(id) ?? 'none'};`;
}

let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(() => {
  act(() => root.unmount());
  vi.clearAllMocks();
});

describe('useVariant', () => {
  it('is null outside every <Experiment>', () => {
    expect(renderToStaticMarkup(<ShowVariant id="homepage-hero" />)).toBe('homepage-hero=none;');
  });

  it('reads the nearest scope for each test, inner scopes winning', () => {
    const html = renderToStaticMarkup(
      <ExperimentScope id="homepage-hero" variant="b">
        <ExperimentScope id="pricing-order" variant="c">
          <ExperimentScope id="homepage-hero" variant="a">
            <ShowVariant id="homepage-hero" />
          </ExperimentScope>
          <ShowVariant id="homepage-hero" />
          <ShowVariant id="pricing-order" />
          <ShowVariant id="constructor" />
        </ExperimentScope>
      </ExperimentScope>,
    );
    expect(html).toBe('homepage-hero=a;homepage-hero=b;pricing-order=c;constructor=none;');
  });
});

describe('<ExperimentScope>', () => {
  it('counts exposures once its marker is on the page, and again when the variant changes', () => {
    act(() => root.render(<ExperimentScope id="homepage-hero" variant="b" />));
    expect(countExposures).toHaveBeenCalledTimes(1);
    act(() => root.render(<ExperimentScope id="homepage-hero" variant="b" />));
    expect(countExposures).toHaveBeenCalledTimes(1);
    act(() => root.render(<ExperimentScope id="homepage-hero" variant="a" />));
    expect(countExposures).toHaveBeenCalledTimes(2);
  });
});
