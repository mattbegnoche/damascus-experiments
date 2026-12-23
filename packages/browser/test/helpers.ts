import type { EventBatch, GoalDefinition, Manifest, PageMatch } from '@damascus/core';
import { afterEach, vi } from 'vitest';

export const SITE = 'site_abcdefghijklmnopqrst';
export const ENDPOINT = 'https://damascus.example.workers.dev';
export const VID = 'Vb3kq9ZrT2xLmN8pQwE4sA';
export const ALL_PAGES: PageMatch = { match: 'all', path: '/', ignoreQuery: true };
const SEND_DELAY_MS = 1_000;

type Count = 'once' | 'every';

export function manifest(goals: GoalDefinition[] = [], gpc = true): Manifest {
  return {
    v: 1,
    site: SITE,
    rev: 1,
    settings: { consent: 'eu', gpc, excludeBots: true },
    experiments: [],
    goals,
  };
}

const base = (key: string, count: Count) => ({ key, name: key, count });

export const goals = {
  click: (
    key: string,
    selector?: string,
    count: Count = 'once',
    page = ALL_PAGES,
  ): GoalDefinition => ({
    ...base(key, count),
    type: 'click',
    settings: { ...(selector === undefined ? {} : { selector }), page },
  }),
  submit: (key: string, successOnly = true): GoalDefinition => ({
    ...base(key, 'once'),
    type: 'submit',
    settings: { successOnly, page: ALL_PAGES },
  }),
  pageview: (key: string, path: string): GoalDefinition => ({
    ...base(key, 'once'),
    type: 'pageview',
    settings: { page: { match: 'exact', path, ignoreQuery: true } },
  }),
  scroll: (key: string, depth: 25 | 50 | 75 | 90 | 100, count: Count = 'once'): GoalDefinition => ({
    ...base(key, count),
    type: 'scroll',
    settings: { depth, page: ALL_PAGES },
  }),
  time: (key: string, seconds: number, activeOnly: boolean): GoalDefinition => ({
    ...base(key, 'once'),
    type: 'time',
    settings: { seconds, activeOnly, page: ALL_PAGES },
  }),
  code: (key: string, event: string, count: Count = 'once'): GoalDefinition => ({
    ...base(key, count),
    type: 'code',
    settings: { event },
  }),
};

export function marker(key: string, variant: string, period = 1, isCounted = true): string {
  const count = isCounted ? ' data-dx-count' : '';
  return `<div data-dx-exp="${key}" data-dx-variant="${variant}" data-dx-period="${period}"${count} style="display:contents"></div>`;
}

interface FakeResponse {
  readonly ok: boolean;
  readonly status: number;
  readonly json: () => Promise<unknown>;
}

export interface Network {
  readonly fetch: ReturnType<
    typeof vi.fn<(url: string, init?: RequestInit) => Promise<FakeResponse>>
  >;
  /** The batches posted to /e, parsed. */
  readonly batches: () => EventBatch[];
  readonly events: () => EventBatch['e'];
}

/** Stubs fetch: /config answers with the manifest (or the status, or the error), /e with 204. */
export function stubNetwork(config: Manifest | number | Error = manifest()): Network {
  const fetch = vi.fn(async (url: string, _init?: RequestInit): Promise<FakeResponse> => {
    if (!url.includes('/config/')) {
      return { ok: true, status: 204, json: async () => null };
    }
    if (config instanceof Error) {
      throw config;
    }
    return typeof config === 'number'
      ? { ok: false, status: config, json: async () => ({}) }
      : { ok: true, status: 200, json: async () => config };
  });
  vi.stubGlobal('fetch', fetch);
  const batches = (): EventBatch[] =>
    fetch.mock.calls
      .filter(([url]) => url.endsWith('/e'))
      .map(([, init]) => JSON.parse(String(init?.body)) as EventBatch);
  return { fetch, batches, events: () => batches().flatMap((batch) => batch.e) };
}

/** Lets the manifest request and the promises after it finish. */
export async function settle(): Promise<void> {
  for (let tick = 0; tick < 20; tick += 1) {
    await Promise.resolve();
  }
}

/** Waits out the send delay, so queued events go. */
export async function sendQueued(): Promise<void> {
  await vi.advanceTimersByTimeAsync(SEND_DELAY_MS);
}

// biome-ignore-start lint/suspicious/noDocumentCookie: tests set up cookies the way a server would.
export function setCookie(name: string, value: string): void {
  document.cookie = `${name}=${value}; Path=/`;
}

export function deleteCookie(name: string): void {
  document.cookie = `${name}=; Path=/; Max-Age=0`;
}
// biome-ignore-end lint/suspicious/noDocumentCookie: tests set up cookies the way a server would.

export function setVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

const originalInnerHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight');
const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');

export function setLayout(layout: {
  scrollHeight?: number;
  innerHeight?: number;
  scrollY?: number;
}): void {
  const define = (target: object, name: string, value: number | undefined): void => {
    if (value !== undefined) {
      Object.defineProperty(target, name, { configurable: true, value });
    }
  };
  define(document.documentElement, 'scrollHeight', layout.scrollHeight);
  define(window, 'innerHeight', layout.innerHeight);
  define(window, 'scrollY', layout.scrollY);
}

function restore(target: object, name: string, descriptor: PropertyDescriptor | undefined): void {
  Reflect.deleteProperty(target, name);
  if (descriptor) {
    Object.defineProperty(target, name, descriptor);
  }
}

afterEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
  for (const name of ['dx_vid', 'dx_consent']) {
    deleteCookie(name);
  }
  history.replaceState(null, '', '/');
  restore(window, 'innerHeight', originalInnerHeight);
  restore(window, 'scrollY', originalScrollY);
  Reflect.deleteProperty(document.documentElement, 'scrollHeight');
  Reflect.deleteProperty(document, 'visibilityState');
  Reflect.deleteProperty(navigator, 'globalPrivacyControl');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
