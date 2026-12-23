import type { Experiment, Finding, Results } from '../../src/api/schemas';
import type { StubRoute, StubRoutes } from './api';
import { COMPLETED, SITE } from './fixtures';
import { analysis, goalResult, results, variantResult } from './results';

/** What the Worker sends for a test nobody has written about. */
export function blankFinding(experimentId: string): Finding {
  return { experimentId, headline: '', learned: [], next: [], tags: [], updatedAt: null };
}

/** Finished Dec 17 with Variant B declared the winner, as on the canvas. */
export const HERO: Experiment = {
  ...COMPLETED,
  id: 'exp_hero',
  key: 'homepage-hero',
  name: 'Homepage hero headline',
  hypothesis: 'Visitors care more about not waiting on a developer than about editing features.',
  variants: [
    { key: 'a', name: 'Build sites your team can edit', weight: 50 },
    { key: 'b', name: 'Ship pages without a developer', weight: 50 },
  ],
  primaryGoal: 'demo-form',
  winner: 'b',
  periodStartedAt: '2026-12-03T15:00:00.000Z',
  startedAt: '2026-12-03T15:00:00.000Z',
  endedAt: '2026-12-17T15:00:00.000Z',
};

export const HERO_ANALYSIS = analysis({
  variants: [
    variantResult({ key: 'a', visitors: 9200, conversions: 552, rate: 0.06 }),
    variantResult({
      key: 'b',
      visitors: 9202,
      conversions: 659,
      rate: 0.0716,
      uplift: 0.194,
      chanceToBeatControl: 0.987,
    }),
  ],
  verdict: {
    status: 'likely_winner',
    leader: 'b',
    chance: 0.987,
    conditions: { chance: true, days: true, conversions: true },
    days: 14,
    minConversions: 552,
    daysRemaining: 0,
  },
});

export const DEMO_FORM = { key: 'demo-form', name: 'Demo Form Submission', isPrimary: true };

/** Results for a finished test, counted over the period it ran. */
export function finishedResults(experiment: Experiment, goals = [goalResult(DEMO_FORM)]): Results {
  return {
    ...results(experiment.id, goals),
    experiment: {
      id: experiment.id,
      period: experiment.period,
      periodStartedAt: experiment.periodStartedAt ?? '',
    },
  };
}

export const HERO_RESULTS = finishedResults(HERO, [
  goalResult({ ...DEMO_FORM, analysis: HERO_ANALYSIS }),
]);

export const HERO_FINDING: Finding = {
  experimentId: HERO.id,
  headline: 'Naming the outcome beat naming the product.',
  learned: [
    'Outcome-first wording works in the homepage hero.',
    'Phone visitors responded more than desktop visitors.',
  ],
  next: ['Use outcome-first wording in the pricing page heading'],
  tags: ['Headlines', 'Homepage'],
  updatedAt: '2026-12-18T10:00:00.000Z',
};

/** Shares one tag with the hero test, spelled another way. */
export const NAV: Experiment = {
  ...COMPLETED,
  id: 'exp_nav',
  key: 'nav-demo-button',
  name: 'Nav “Get a demo” button',
  winner: 'b',
  periodStartedAt: '2026-11-04T15:00:00.000Z',
  startedAt: '2026-11-04T15:00:00.000Z',
  endedAt: '2026-11-18T15:00:00.000Z',
};

export const NAV_FINDING: Finding = {
  experimentId: NAV.id,
  headline: 'A filled nav button beat the outline one.',
  learned: [],
  next: [],
  tags: ['Navigation', 'homepage'],
  updatedAt: '2026-11-19T10:00:00.000Z',
};

/** Shares two tags with the hero test; control won. */
export const LOGOS: Experiment = {
  ...COMPLETED,
  id: 'exp_logos',
  key: 'hero-logos',
  name: 'Customer logos under the hero',
  winner: 'a',
  periodStartedAt: '2026-09-16T15:00:00.000Z',
  startedAt: '2026-09-16T15:00:00.000Z',
  endedAt: '2026-10-14T15:00:00.000Z',
};

export const LOGOS_FINDING: Finding = {
  experimentId: LOGOS.id,
  headline: 'Customer logos under the hero changed nothing measurable.',
  learned: [],
  next: [],
  tags: ['Social proof', 'Homepage', 'Headlines'],
  updatedAt: '2026-10-15T10:00:00.000Z',
};

/** About another page entirely. */
export const BILLING: Experiment = {
  ...COMPLETED,
  id: 'exp_billing',
  key: 'annual-billing',
  name: 'Annual billing by default',
  status: 'archived',
  winner: null,
  page: { match: 'exact', path: '/pricing' },
};

export const BILLING_FINDING: Finding = {
  experimentId: BILLING.id,
  headline: 'Annual prices first raised annual plan starts.',
  learned: [],
  next: [],
  tags: ['Pricing'],
  updatedAt: '2026-09-10T10:00:00.000Z',
};

export const FINDING_EXPERIMENTS: readonly Experiment[] = [HERO, NAV, LOGOS, BILLING];

/** Most recently saved first, as the Worker lists them. */
export const SITE_FINDINGS: readonly Finding[] = [
  HERO_FINDING,
  NAV_FINDING,
  LOGOS_FINDING,
  BILLING_FINDING,
];

function savedFinding(experimentId: string, body: unknown, now: string): Finding {
  const fields = typeof body === 'object' && body !== null ? body : {};
  return { ...blankFinding(experimentId), ...fields, experimentId, updatedAt: now };
}

/**
 * A stand-in for the Worker's finding routes on the test site that keeps
 * what the app saves, so the site's list and a refetch see it.
 */
export function fakeFindings(
  experiments: readonly Experiment[],
  initial: readonly Finding[],
  now: string,
): StubRoutes {
  let findings = [...initial];

  function read(experimentId: string): StubRoute {
    return () => ({
      data:
        findings.find((finding) => finding.experimentId === experimentId) ??
        blankFinding(experimentId),
    });
  }

  function save(experimentId: string): StubRoute {
    return ({ body }) => {
      const saved = savedFinding(experimentId, body, now);
      findings = [saved, ...findings.filter((finding) => finding.experimentId !== experimentId)];
      return { data: saved };
    };
  }

  const perExperiment = experiments.flatMap(({ id }) => [
    [`GET /api/experiments/${id}/finding`, read(id)] as const,
    [`PUT /api/experiments/${id}/finding`, save(id)] as const,
  ]);
  return Object.fromEntries([
    [`GET /api/sites/${SITE.id}/findings`, () => ({ data: findings })],
    ...perExperiment,
  ]);
}
