import type { Manifest } from '@damascus/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Runtime } from '../src/runtime';
import { createRuntime } from '../src/runtime';
import {
  ENDPOINT,
  goals,
  manifest,
  marker,
  type Network,
  SITE,
  sendQueued,
  setLayout,
  settle,
  setVisibility,
  stubNetwork,
  VID,
} from './helpers';

let runtime: Runtime | undefined;

async function start(config?: Manifest | number | Error): Promise<Network> {
  const network = stubNetwork(config);
  runtime = createRuntime({ site: SITE, endpoint: ENDPOINT }, VID);
  await settle();
  return network;
}

const click = (selector: string): void => document.querySelector<HTMLElement>(selector)?.click();
const submit = (selector: string): void => {
  document
    .querySelector(selector)
    ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
};
const scrollTo = (scrollY: number): void => {
  setLayout({ scrollY });
  document.dispatchEvent(new Event('scroll'));
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  runtime?.stop();
  runtime = undefined;
});

describe('exposures', () => {
  it('sends one per counted test and period, remembered across page loads', async () => {
    document.body.innerHTML =
      marker('hero', 'b') + marker('hero', 'b') + marker('pricing', 'a', 1, false);
    const first = await start();
    expect(first.fetch).toHaveBeenCalledWith(`${ENDPOINT}/config/${SITE}`);
    await sendQueued();
    expect(first.events()).toEqual([{ t: 'x', k: 'hero', b: 'b', p: 1 }]);
    expect(first.batches()[0]).toMatchObject({ s: SITE, v: VID, u: '/' });
    expect(first.fetch).toHaveBeenCalledWith(
      `${ENDPOINT}/e`,
      expect.objectContaining({ method: 'POST', keepalive: true }),
    );

    runtime?.stop();
    const reload = await start();
    await sendQueued();
    expect(reload.batches()).toEqual([]);

    document.body.innerHTML = marker('hero', 'b', 2);
    runtime?.scan();
    await sendQueued();
    expect(reload.events()).toEqual([{ t: 'x', k: 'hero', b: 'b', p: 2 }]);
  });

  it('counts markers that arrive after the page was counted, without a second page view', async () => {
    const network = await start(manifest([goals.pageview('home-view', '/')]));
    runtime?.expose();
    document.body.innerHTML = marker('hero', 'b');
    runtime?.expose();
    runtime?.expose();
    await sendQueued();
    expect(network.events()).toEqual([
      { t: 'c', g: 'home-view' },
      { t: 'x', k: 'hero', b: 'b', p: 1 },
    ]);
  });

  it('counts no markers before the manifest arrives', async () => {
    const network = stubNetwork();
    document.body.innerHTML = marker('hero', 'b');
    runtime = createRuntime({ site: SITE, endpoint: ENDPOINT }, VID);
    runtime.expose();
    runtime.stop();
    await settle();
    await sendQueued();
    expect(network.batches()).toEqual([]);
  });

  it('skips malformed markers', async () => {
    document.body.innerHTML = [
      marker('Not A Key', 'b'),
      marker('hero', ''),
      marker('hero', 'b', 0),
      '<div data-dx-exp="hero" data-dx-variant="b" data-dx-count></div>',
    ].join('');
    const network = await start();
    await sendQueued();
    expect(network.batches()).toEqual([]);
  });
});

describe('goals', () => {
  it('counts page views on matching pages only', async () => {
    history.replaceState(null, '', '/pricing');
    const network = await start(
      manifest([goals.pageview('pricing-view', '/pricing'), goals.pageview('home-view', '/')]),
    );
    await sendQueued();
    expect(network.events()).toEqual([{ t: 'c', g: 'pricing-view' }]);
  });

  it('counts clicks on goal targets, by attribute or selector', async () => {
    document.body.innerHTML = `
      <a data-dx-goal="cta"><span id="inner">Go</span></a>
      <button dx-goal="webflow-cta">Go</button>
      <button class="buy">Buy</button>
      <button data-dx-goal="pricing-cta">Elsewhere</button>
      <button id="other">Other</button>`;
    const network = await start(
      manifest([
        goals.click('cta'),
        goals.click('webflow-cta'),
        goals.click('buy', '.buy'),
        goals.click('broken', '[['),
        goals.click('pricing-cta', undefined, 'once', {
          match: 'exact',
          path: '/pricing',
          ignoreQuery: true,
        }),
      ]),
    );
    for (const target of [
      '#inner',
      '[dx-goal]',
      '.buy',
      '[data-dx-goal="pricing-cta"]',
      '#other',
    ]) {
      click(target);
    }
    await sendQueued();
    expect(network.events()).toEqual([
      { t: 'c', g: 'cta' },
      { t: 'c', g: 'webflow-cta' },
      { t: 'c', g: 'buy' },
    ]);
  });

  it('counts form submissions, waiting for a Webflow success message when asked', async () => {
    document.body.innerHTML = `
      <form id="plain" data-dx-goal="contact"></form>
      <div class="w-form">
        <form id="webflow" data-dx-goal="newsletter"></form>
        <div class="w-form-done" style="display:none"></div>
      </div>
      <div class="w-form">
        <form id="eager" data-dx-goal="eager"></form>
        <div class="w-form-done" style="display:none"></div>
      </div>`;
    const network = await start(
      manifest([goals.submit('contact'), goals.submit('newsletter'), goals.submit('eager', false)]),
    );
    submit('#plain');
    submit('#webflow');
    submit('#eager');
    await sendQueued();
    expect(network.events()).toEqual([
      { t: 'c', g: 'contact' },
      { t: 'c', g: 'eager' },
    ]);
    document
      .querySelector<HTMLElement>('#webflow + .w-form-done')
      ?.style.setProperty('display', 'block');
    await vi.advanceTimersByTimeAsync(250);
    await sendQueued();
    expect(network.events()).toContainEqual({ t: 'c', g: 'newsletter' });
  });

  it('counts each scroll depth once per page view', async () => {
    setLayout({ scrollHeight: 4000, innerHeight: 1000, scrollY: 0 });
    const network = await start(
      manifest([goals.scroll('half', 50, 'every'), goals.scroll('bottom', 100, 'every')]),
    );
    scrollTo(1000);
    scrollTo(1200);
    scrollTo(3000);
    scrollTo(3000);
    runtime?.scan();
    await sendQueued();
    expect(network.events()).toEqual([
      { t: 'c', g: 'half' },
      { t: 'c', g: 'bottom' },
      { t: 'c', g: 'half' },
      { t: 'c', g: 'bottom' },
    ]);
  });

  it('leaves hidden time out of active time on page', async () => {
    setVisibility('visible');
    const network = await start(
      manifest([goals.time('active', 10, true), goals.time('total', 10, false)]),
    );
    await vi.advanceTimersByTimeAsync(5_000);
    setVisibility('hidden');
    await vi.advanceTimersByTimeAsync(6_000);
    expect(network.events()).toEqual([{ t: 'c', g: 'total' }]);
    setVisibility('visible');
    await vi.advanceTimersByTimeAsync(5_000);
    await sendQueued();
    expect(network.events()).toEqual([
      { t: 'c', g: 'total' },
      { t: 'c', g: 'active' },
    ]);
  });

  it('counts code goals by event name, keeping only clean values', async () => {
    const network = await start(
      manifest([goals.code('signup', 'signup'), goals.code('order', 'order', 'every')]),
    );
    runtime?.convert('signup');
    runtime?.convert('order', 49.5);
    runtime?.convert('order', -1);
    runtime?.convert('order', Number.NaN);
    runtime?.convert('order', '5' as unknown as number);
    runtime?.convert('nobody-listens');
    await sendQueued();
    expect(network.events()).toEqual([
      { t: 'c', g: 'signup' },
      { t: 'c', g: 'order', n: 49.5 },
      { t: 'c', g: 'order' },
      { t: 'c', g: 'order' },
      { t: 'c', g: 'order' },
    ]);
  });

  it('counts a once-only goal again only after a new exposure', async () => {
    document.body.innerHTML = `${marker('hero', 'a')}<button data-dx-goal="cta">Go</button>`;
    const first = await start(manifest([goals.click('cta')]));
    click('button');
    click('button');
    await sendQueued();
    expect(first.events()).toEqual([
      { t: 'x', k: 'hero', b: 'a', p: 1 },
      { t: 'c', g: 'cta' },
    ]);

    runtime?.stop();
    const reload = await start(manifest([goals.click('cta')]));
    click('button');
    await sendQueued();
    expect(reload.batches()).toEqual([]);

    document.body.innerHTML = `${marker('hero', 'a', 2)}<button data-dx-goal="cta">Go</button>`;
    runtime?.scan();
    click('button');
    await sendQueued();
    expect(reload.events()).toEqual([
      { t: 'x', k: 'hero', b: 'a', p: 2 },
      { t: 'c', g: 'cta' },
    ]);
  });

  it('keeps conversions made while the manifest loads', async () => {
    const network = stubNetwork(manifest([goals.code('signup', 'signup')]));
    runtime = createRuntime({ site: SITE, endpoint: ENDPOINT }, VID);
    runtime.convert('signup');
    await settle();
    await sendQueued();
    expect(network.events()).toEqual([{ t: 'c', g: 'signup' }]);
  });

  it('treats a client-side navigation as a new page view', async () => {
    const network = await start(manifest([goals.pageview('pricing-view', '/pricing')]));
    history.pushState(null, '', '/pricing');
    document.body.innerHTML = marker('pricing', 'b');
    runtime?.scan();
    await sendQueued();
    expect(network.events()).toEqual([
      { t: 'x', k: 'pricing', b: 'b', p: 1 },
      { t: 'c', g: 'pricing-view' },
    ]);
    expect(network.batches()[0]?.u).toBe('/pricing');
  });
});

describe('sending', () => {
  it('sends at most 25 events a request, and the rest when the page hides', async () => {
    const network = await start(manifest([goals.code('tick', 'tick', 'every')]));
    for (let index = 0; index < 30; index += 1) {
      runtime?.convert('tick');
    }
    expect(network.batches().map((batch) => batch.e.length)).toEqual([25]);
    setVisibility('hidden');
    expect(network.batches().map((batch) => batch.e.length)).toEqual([25, 5]);
    runtime?.convert('tick');
    window.dispatchEvent(new Event('pagehide'));
    expect(network.batches().map((batch) => batch.e.length)).toEqual([25, 5, 1]);
  });

  it('sends nothing when Global Privacy Control is on and the site honors it', async () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
    document.body.innerHTML = marker('hero', 'b');
    const honored = await start(manifest([], true));
    await sendQueued();
    expect(honored.batches()).toEqual([]);

    runtime?.stop();
    const ignored = await start(manifest([], false));
    await sendQueued();
    expect(ignored.events()).toEqual([{ t: 'x', k: 'hero', b: 'b', p: 1 }]);
  });

  it.each([404, new Error('offline')])(
    'sends nothing when the manifest fails: %s',
    async (failure) => {
      document.body.innerHTML = marker('hero', 'b');
      const network = await start(failure);
      runtime?.convert('signup');
      runtime?.scan();
      await sendQueued();
      expect(network.batches()).toEqual([]);
    },
  );

  it('stops listening and drops queued events when stopped', async () => {
    document.body.innerHTML = '<button data-dx-goal="cta">Go</button>';
    const network = await start(manifest([goals.click('cta', undefined, 'every')]));
    click('button');
    runtime?.stop();
    click('button');
    runtime?.scan();
    await sendQueued();
    expect(network.batches()).toEqual([]);
  });

  it('starts nothing when stopped before the manifest arrives', async () => {
    document.body.innerHTML = marker('hero', 'b');
    const network = stubNetwork();
    runtime = createRuntime({ site: SITE, endpoint: ENDPOINT }, VID);
    runtime.stop();
    await settle();
    await sendQueued();
    expect(network.batches()).toEqual([]);
  });
});
