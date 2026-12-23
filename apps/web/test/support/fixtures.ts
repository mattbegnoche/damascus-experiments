import type { Experiment, Site } from '../../src/api/schemas';

export const TOKEN = 'local-token-0123456789abcdefghijkl';
export const EXPIRES_AT = '2026-12-29T21:00:00.000Z';
/** Two days into the running test below, so it shows "Day 2". */
export const NOW = Date.parse('2026-12-24T12:00:00.000Z');

const WORKSPACE_ID = 'ws_portfolio';

export const SITE: Site = {
  id: 'site_portfolio',
  workspaceId: WORKSPACE_ID,
  name: 'Portfolio',
  domain: 'mattbegnoche.com',
  platform: 'astro',
};

export const OTHER_SITE: Site = {
  id: 'site_shop',
  workspaceId: WORKSPACE_ID,
  name: 'Shop',
  domain: 'shop.example',
  platform: 'next',
};

type ExperimentFields = Partial<Experiment> & Pick<Experiment, 'id' | 'key' | 'name' | 'status'>;

function experiment(fields: ExperimentFields): Experiment {
  return {
    siteId: SITE.id,
    hypothesis: null,
    page: { match: 'exact', path: '/' },
    audience: null,
    traffic: 100,
    variants: [
      { key: 'a', name: 'Control', weight: 50 },
      { key: 'b', name: 'Variant B', weight: 50 },
    ],
    primaryGoal: 'view-all-works',
    secondaryGoals: [],
    winner: null,
    period: 1,
    periodStartedAt: null,
    startedAt: null,
    endedAt: null,
    updatedAt: '2026-12-22T18:28:23.548Z',
    ...fields,
  };
}

export const RUNNING = experiment({
  id: 'exp_running',
  key: 'homepage-aa',
  name: 'Homepage A/A check',
  status: 'running',
  periodStartedAt: '2026-12-22T18:28:23.548Z',
  startedAt: '2026-12-22T18:28:23.548Z',
});

export const PAUSED = experiment({
  id: 'exp_paused',
  key: 'pricing-layout',
  name: 'Pricing page layout',
  status: 'paused',
  page: { match: 'exact', path: '/pricing' },
  periodStartedAt: '2026-12-09T10:00:00.000Z',
  startedAt: '2026-12-09T10:00:00.000Z',
});

export const DRAFT = experiment({
  id: 'exp_draft',
  key: 'hero-copy',
  name: 'Hero copy',
  status: 'draft',
});

export const COMPLETED = experiment({
  id: 'exp_completed',
  key: 'cta-color',
  name: 'CTA color',
  status: 'completed',
  winner: 'b',
  periodStartedAt: '2025-11-01T10:00:00.000Z',
  startedAt: '2025-11-01T10:00:00.000Z',
  endedAt: '2025-11-20T10:00:00.000Z',
});

export const EXPERIMENTS: readonly Experiment[] = [RUNNING, PAUSED, DRAFT, COMPLETED];
