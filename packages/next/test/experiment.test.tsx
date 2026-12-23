import type { Assignments, Logger } from '@damascus/core/server';
import type { ReactElement, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Mock } from 'vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExperimentProps } from '../src/experiment';
import { Experiment, renderExperiment, Variant } from '../src/experiment';
import { useVariant } from '../src/scope';
import { STATE_HEADER, serializeState } from '../src/state';
import { HERO } from './helpers';

const headers = vi.hoisted(() => vi.fn<() => Promise<Headers>>());
vi.mock('next/headers', () => ({ headers }));
vi.mock('@damascus/browser', () => ({ countExposures: vi.fn() }));

const CONTROL = '<h1>Built to last</h1>';
const CHALLENGER = '<h1>Delivered in two weeks</h1>';

function hero(id = 'homepage-hero'): ReactElement<ExperimentProps> {
  return (
    <Experiment id={id}>
      <Variant name="a">
        <h1>Built to last</h1>
      </Variant>
      <Variant name="b">
        <h1>Delivered in two weeks</h1>
      </Variant>
    </Experiment>
  );
}

function ShowVariant({ id }: { readonly id: string }): ReactNode {
  return `variant=${useVariant(id) ?? 'none'}`;
}

let logger: { warn: Mock<Logger['warn']> };

/** Renders an <Experiment> element the way the page would, with these assignments. */
function render(element: ReactElement<ExperimentProps>, assignments: Assignments | null): string {
  return renderToStaticMarkup(renderExperiment({ ...element.props, assignments }, logger));
}

const marker = (variant: string, flags: string, period = 2): string =>
  `<div data-dx-exp="homepage-hero" data-dx-variant="${variant}" data-dx-period="${period}"${flags} style="display:contents">`;

beforeEach(() => {
  logger = { warn: vi.fn<Logger['warn']>() };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('renderExperiment', () => {
  it("renders only the visitor's variant, inside a counted marker", () => {
    expect(render(hero(), HERO)).toBe(`${marker('b', ' data-dx-count=""')}${CHALLENGER}</div>`);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('marks a forced variant and leaves it uncounted', () => {
    const forced = { 'homepage-hero': { variant: 'b', period: 2, counted: false, forced: true } };
    expect(render(hero(), forced)).toBe(`${marker('b', ' data-dx-forced=""')}${CHALLENGER}</div>`);
  });

  it('shows control, unmarked, when the test is not running on this page', () => {
    expect(render(hero(), {})).toBe(CONTROL);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('shows control and explains when proxy.ts did not run', () => {
    expect(render(hero(), null)).toBe(CONTROL);
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('damascusProxy()'));
  });

  it.each(['Homepage Hero', '-hero'])('shows control for the bad id %j', (id) => {
    expect(render(hero(id), { [id]: HERO['homepage-hero'] } as Assignments)).toBe(CONTROL);
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('experiment key'));
  });

  it('never mistakes an object property for a test', () => {
    expect(render(hero('constructor'), {})).toBe(CONTROL);
  });

  it('shows control, uncounted, when the chosen variant has no <Variant>', () => {
    const third = { 'homepage-hero': { variant: 'c', period: 2, counted: true, forced: false } };
    expect(render(hero(), third)).toBe(`${marker('a', '')}${CONTROL}</div>`);
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('<Variant name="c">'));
  });

  it('warns about a missing control and skips variants with bad names', () => {
    const element = (
      <Experiment id="homepage-hero">
        <Variant name="B">
          <p>never shown</p>
        </Variant>
        <Variant name="b">
          <p>first b</p>
        </Variant>
        <Variant name="b">
          <p>second b</p>
        </Variant>
        <p>not a variant</p>
      </Experiment>
    );
    expect(render(element, HERO)).toBe(`${marker('b', ' data-dx-count=""')}<p>first b</p></div>`);
    expect(render(element, {})).toBe('');
    const warnings = logger.warn.mock.calls.map(([message]) => String(message));
    expect(warnings).toEqual(
      expect.arrayContaining([
        expect.stringContaining('<Variant name="B"> is not a variant key'),
        expect.stringContaining('no <Variant name="a">'),
      ]),
    );
  });

  it('gives client components inside a <Variant> the variant', () => {
    const element = (
      <Experiment id="homepage-hero">
        <Variant name="a">
          <ShowVariant id="homepage-hero" />
        </Variant>
        <Variant name="b">
          <ShowVariant id="homepage-hero" />
        </Variant>
      </Experiment>
    );
    expect(render(element, HERO)).toBe(`${marker('b', ' data-dx-count=""')}variant=b</div>`);
  });

  it('wraps other children as they are, for client components that call useVariant', () => {
    const element = (
      <Experiment id="homepage-hero">
        <ShowVariant id="homepage-hero" />
        <ShowVariant id="pricing-order" />
      </Experiment>
    );
    expect(render(element, HERO)).toBe(
      `${marker('b', ' data-dx-count=""')}variant=bvariant=none</div>`,
    );
    expect(render(element, {})).toBe('variant=nonevariant=none');
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('lets nested experiments see both variants', () => {
    const pricing = { variant: 'c', period: 1, counted: true, forced: false };
    const inner = renderExperiment(
      {
        id: 'pricing-order',
        assignments: { ...HERO, 'pricing-order': pricing },
        children: (
          <>
            <ShowVariant id="homepage-hero" />,<ShowVariant id="pricing-order" />
          </>
        ),
      },
      logger,
    );
    const html = render(<Experiment id="homepage-hero">{inner}</Experiment>, HERO);
    expect(html).toContain('variant=b,variant=c');
  });
});

describe('<Experiment>', () => {
  it('reads the assignments proxy.ts left on the request', async () => {
    headers.mockResolvedValue(new Headers({ [STATE_HEADER]: serializeState(HERO) }));
    const html = renderToStaticMarkup(await Experiment(hero().props));
    expect(html).toBe(`${marker('b', ' data-dx-count=""')}${CHALLENGER}</div>`);
  });

  it('explains a missing proxy only in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    headers.mockResolvedValue(new Headers());

    vi.stubEnv('NODE_ENV', 'production');
    expect(renderToStaticMarkup(await Experiment(hero().props))).toBe(CONTROL);
    expect(warn).not.toHaveBeenCalled();

    vi.stubEnv('NODE_ENV', 'development');
    expect(renderToStaticMarkup(await Experiment(hero().props))).toBe(CONTROL);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('damascusProxy()'), '');
  });

  it('renders a <Variant> on its own as its children', () => {
    expect(renderToStaticMarkup(<Variant name="a">plain</Variant>)).toBe('plain');
  });
});
