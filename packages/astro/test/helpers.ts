import type { Manifest } from '@damascus/core';

export const SITE = 'site_abcdefghijklmnopqrst';
export const ENDPOINT = 'https://damascus.example.workers.dev';
export const VID = 'Vb3kq9ZrT2xLmN8pQwE4sA';
export const SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';

export const HERO_VARIANTS = [
  { key: 'a', weight: 50 },
  { key: 'b', weight: 50 },
];

export function manifest(overrides: Partial<Manifest> = {}): Manifest {
  return {
    v: 1,
    site: SITE,
    rev: 1,
    settings: { consent: 'none', gpc: true, excludeBots: true },
    experiments: [
      {
        key: 'homepage-hero',
        status: 'running',
        page: { match: 'exact', path: '/', ignoreQuery: true },
        traffic: 100,
        variants: HERO_VARIANTS,
        period: 1,
      },
    ],
    goals: [],
    ...overrides,
  };
}
