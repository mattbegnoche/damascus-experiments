import type { Manifest } from '@damascus/core';
import type { Assignments } from '@damascus/core/server';

export const SITE = 'site_abcdefghijklmnopqrst';
export const ENDPOINT = 'https://damascus.example.workers.dev';
export const VID = 'Vb3kq9ZrT2xLmN8pQwE4sA';
export const SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15';

export const HERO: Assignments = {
  'homepage-hero': { variant: 'b', period: 2, counted: true, forced: false },
};

/** A manifest with one running 50/50 test on the home page. */
export function manifest(overrides: Partial<Manifest> = {}): Manifest {
  return {
    v: 1,
    site: SITE,
    rev: 1,
    settings: { consent: 'none', gpc: false, excludeBots: true },
    experiments: [
      {
        key: 'homepage-hero',
        status: 'running',
        page: { match: 'exact', path: '/', ignoreQuery: true },
        traffic: 100,
        variants: [
          { key: 'a', weight: 50 },
          { key: 'b', weight: 50 },
        ],
        period: 1,
      },
    ],
    goals: [],
    ...overrides,
  };
}
