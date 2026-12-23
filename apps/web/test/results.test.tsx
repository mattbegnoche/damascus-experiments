import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Experiment } from '../src/api/schemas';
import { SIGNED_IN, sentBodies, stubApi } from './support/api';
import { COMPLETED, DRAFT, EXPERIMENTS, NOW, PAUSED, RUNNING, SITE } from './support/fixtures';
import { renderApp } from './support/render';
import { analysis, goalResult, results, VARIANT_B_RESULT, variantResult } from './support/results';

const RESULTS_KEY = `GET /api/experiments/${RUNNING.id}/results`;
const EXPERIMENTS_KEY = `GET /api/sites/${SITE.id}/experiments`;

/** Paused, then archived with no winner declared. */
const ARCHIVED: Experiment = {
  ...COMPLETED,
  id: 'exp_archived',
  key: 'old-hero',
  name: 'Old hero',
  status: 'archived',
  winner: null,
};

/** Archived while still a draft. */
const ARCHIVED_DRAFT: Experiment = {
  ...DRAFT,
  id: 'exp_archived_draft',
  key: 'never-ran',
  name: 'Never ran',
  status: 'archived',
  endedAt: '2026-12-20T10:00:00.000Z',
};

function experimentPath(experimentId: string): string {
  return `/sites/${SITE.id}/experiments/${experimentId}`;
}

describe('results', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the verdict, each variant and how far the minimums are', async () => {
    stubApi(SIGNED_IN);
    renderApp(experimentPath(RUNNING.id));

    const verdict = await screen.findByRole('region', { name: 'No clear winner yet' });
    expect(within(verdict).getByText(/^Variant B is ahead \(84\.0%\)/)).toBeTruthy();
    expect(within(verdict).getByText('84.0%')).toBeTruthy();
    expect(within(verdict).getByText('+20.0%')).toBeTruthy();
    expect(within(verdict).getByText('In ≈ 9 days')).toBeTruthy();

    const table = screen.getByRole('table', { name: 'Variants' });
    const [control, challenger] = within(table).getAllByRole('row').slice(1);
    expect(within(control as HTMLElement).getByText('Baseline')).toBeTruthy();
    expect(within(control as HTMLElement).getByText('5.00%')).toBeTruthy();
    expect(within(challenger as HTMLElement).getByText('+20.0%')).toBeTruthy();
    expect(
      within(challenger as HTMLElement)
        .getByRole('meter', { name: 'Chance to beat control' })
        .getAttribute('aria-valuetext'),
    ).toBe('84.0%');

    const minimums = screen.getByRole('region', { name: 'Minimums' });
    const progress = (name: string) =>
      within(minimums).getByRole('meter', { name }).getAttribute('aria-valuetext');
    expect(progress("Leader's Chance")).toBe('84.0% of 99%');
    expect(progress('Full Days Running')).toBe('2 of 7');
    expect(progress('Conversions per Variant')).toBe('50 of 300');
    expect(within(minimums).getByText('0 of 3 conditions met')).toBeTruthy();

    const health = screen.getByRole('region', { name: 'Health' });
    expect(within(health).getByText('Sample ratio OK (50.00 / 50.00)')).toBeTruthy();
    expect(
      within(health).getByText('Counting since Dec 22, when this period started'),
    ).toBeTruthy();
  });

  it('shows no chances before anyone visits', async () => {
    const unseen = analysis({
      variants: [
        variantResult({ key: 'a', visitors: 0, conversions: 0, rate: null }),
        variantResult({
          key: 'b',
          visitors: 0,
          conversions: 0,
          rate: null,
          chanceToBeatControl: 0.5,
        }),
      ],
      verdict: { leader: null, chance: 0.5, minConversions: 0, daysRemaining: null },
    });
    stubApi({
      ...SIGNED_IN,
      [RESULTS_KEY]: {
        data: results(RUNNING.id, [
          goalResult({ key: 'view-all-works', isPrimary: true, analysis: unseen }),
        ]),
      },
    });
    renderApp(experimentPath(RUNNING.id));
    const verdict = await screen.findByRole('region', { name: 'Waiting for visitors' });
    expect(within(verdict).queryByText('50.0%')).toBeNull();
    const table = screen.getByRole('table', { name: 'Variants' });
    expect(within(table).queryByRole('meter')).toBeNull();
    const minimums = screen.getByRole('region', { name: 'Minimums' });
    expect(
      within(minimums)
        .getByRole('meter', { name: "Leader's Chance" })
        .getAttribute('aria-valuetext'),
    ).toBe('— of 99%');
  });

  it('switches between goals, keeping the choice in the address', async () => {
    const likely = analysis({
      verdict: {
        status: 'likely_winner',
        chance: 0.97,
        conditions: { chance: false, days: true, conversions: true },
        daysRemaining: 0,
      },
    });
    stubApi({
      ...SIGNED_IN,
      [RESULTS_KEY]: {
        data: results(RUNNING.id, [
          goalResult({ key: 'view-all-works', name: 'View All Click', isPrimary: true }),
          goalResult({ key: 'signup', name: 'Signup Click', analysis: likely }),
        ]),
      },
    });
    const { router, user } = renderApp(experimentPath(RUNNING.id));
    await screen.findByRole('region', { name: 'No clear winner yet' });

    await user.click(screen.getByRole('radio', { name: 'Signup Click' }));
    expect(
      await screen.findByRole('region', { name: 'Variant B is very likely better' }),
    ).toBeTruthy();
    expect(router.state.location.search).toEqual({ goal: 'signup' });
  });

  it('opens the goal the address names', async () => {
    stubApi({
      ...SIGNED_IN,
      [RESULTS_KEY]: {
        data: results(RUNNING.id, [
          goalResult({ key: 'view-all-works', isPrimary: true }),
          goalResult({
            key: 'signup',
            analysis: analysis({ verdict: { leader: null } }),
          }),
        ]),
      },
    });
    renderApp(`${experimentPath(RUNNING.id)}?goal=signup`);
    const verdict = await screen.findByRole('region', { name: 'No clear winner yet' });
    expect(within(verdict).getByText(/^Neither variant is ahead yet\./)).toBeTruthy();
  });

  it('shows a declared winner', async () => {
    stubApi({
      ...SIGNED_IN,
      [`GET /api/experiments/${COMPLETED.id}/results`]: {
        data: results(COMPLETED.id, [goalResult({ key: 'view-all-works', isPrimary: true })]),
      },
    });
    renderApp(`${experimentPath(COMPLETED.id)}?tab=results`);
    const verdict = await screen.findByRole('region', { name: 'Variant B won' });
    // It ended short of the minimums, which only get a card while a test runs.
    expect(within(verdict).getByText('Not met')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Minimums' })).toBeNull();
  });

  it('gives a paused test no pace, since nothing is counted', async () => {
    stubApi({
      ...SIGNED_IN,
      [`GET /api/experiments/${PAUSED.id}/results`]: {
        data: results(PAUSED.id, [goalResult({ key: 'view-all-works', isPrimary: true })]),
      },
    });
    renderApp(experimentPath(PAUSED.id));
    const verdict = await screen.findByRole('region', { name: 'No clear winner yet' });
    expect(within(verdict).getByText(/It hasn't reached 7 full days/)).toBeTruthy();
    expect(within(verdict).getByText(/The test is paused/)).toBeTruthy();
    expect(within(verdict).getByText('Not yet')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Minimums' })).toBeTruthy();
  });

  it('says where an archived test stood when it ended', async () => {
    stubApi({
      ...SIGNED_IN,
      [EXPERIMENTS_KEY]: { data: [...EXPERIMENTS, ARCHIVED] },
      [`GET /api/experiments/${ARCHIVED.id}/results`]: {
        data: results(ARCHIVED.id, [goalResult({ key: 'view-all-works', isPrimary: true })]),
      },
    });
    renderApp(`${experimentPath(ARCHIVED.id)}?tab=results`);
    const verdict = await screen.findByRole('region', { name: 'Ended without a winner' });
    expect(within(verdict).getByText(/^When it ended, Variant B was ahead/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Minimums' })).toBeNull();
  });

  it('says a test archived before it launched never ran', async () => {
    const fetchMock = stubApi({
      ...SIGNED_IN,
      [EXPERIMENTS_KEY]: { data: [...EXPERIMENTS, ARCHIVED_DRAFT] },
    });
    renderApp(experimentPath(ARCHIVED_DRAFT.id));
    expect(await screen.findByRole('heading', { name: 'Never launched' })).toBeTruthy();
    expect(sentBodies(fetchMock, `GET /api/experiments/${ARCHIVED_DRAFT.id}/results`)).toEqual([]);
  });

  it('says a draft has no results yet, without asking for them', async () => {
    const fetchMock = stubApi(SIGNED_IN);
    renderApp(experimentPath(DRAFT.id));
    expect(await screen.findByRole('heading', { name: 'Not launched yet' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Traffic Split' })).toBeTruthy();
    expect(sentBodies(fetchMock, `GET /api/experiments/${DRAFT.id}/results`)).toEqual([]);
  });

  it('warns when visitors are not splitting as planned', async () => {
    stubApi({
      ...SIGNED_IN,
      [RESULTS_KEY]: {
        data: results(RUNNING.id, [
          goalResult({
            key: 'view-all-works',
            isPrimary: true,
            analysis: analysis({ srm: { mismatch: true, shares: [0.551, 0.449] } }),
          }),
        ]),
      },
    });
    renderApp(experimentPath(RUNNING.id));
    const health = await screen.findByRole('region', { name: 'Health' });
    expect(within(health).getByText(/^Sample ratio mismatch \(55\.10 \/ 44\.90\)/)).toBeTruthy();
  });

  it('compares three or more variants by chance to be best', async () => {
    const threeWay = analysis({
      variants: [
        variantResult({ key: 'a' }),
        { ...VARIANT_B_RESULT, chanceToBeBest: 0.62 },
        variantResult({ key: 'c', uplift: -0.1, chanceToBeatControl: 0.2, chanceToBeBest: 0.08 }),
      ],
    });
    stubApi({
      ...SIGNED_IN,
      [EXPERIMENTS_KEY]: {
        data: [
          {
            ...RUNNING,
            variants: [...RUNNING.variants, { key: 'c', name: 'Shorter headline', weight: 0 }],
          },
        ],
      },
      [RESULTS_KEY]: {
        data: results(RUNNING.id, [
          goalResult({ key: 'view-all-works', isPrimary: true, analysis: threeWay }),
        ]),
      },
    });
    renderApp(experimentPath(RUNNING.id));
    const table = await screen.findByRole('table', { name: 'Variants' });
    expect(within(table).getByRole('columnheader', { name: 'Chance to Be Best' })).toBeTruthy();
    expect(within(table).getByText('Shorter headline')).toBeTruthy();
    expect(within(table).getByText('62.0%')).toBeTruthy();
  });

  it('leaves a variant without traffic out of the comparison', async () => {
    stubApi({
      ...SIGNED_IN,
      [EXPERIMENTS_KEY]: {
        data: [
          {
            ...RUNNING,
            variants: [...RUNNING.variants, { key: 'c', name: 'Shorter headline', weight: 0 }],
          },
        ],
      },
      [RESULTS_KEY]: {
        data: results(RUNNING.id, [
          goalResult({
            key: 'view-all-works',
            isPrimary: true,
            analysis: analysis({
              variants: [
                variantResult({ key: 'a' }),
                VARIANT_B_RESULT,
                variantResult({ key: 'c', visitors: 0, conversions: 0, rate: null }),
              ],
            }),
          }),
        ]),
      },
    });
    renderApp(experimentPath(RUNNING.id));
    const table = await screen.findByRole('table', { name: 'Variants' });
    expect(within(table).queryByRole('columnheader', { name: 'Chance to Be Best' })).toBeNull();
    const verdict = screen.getByRole('region', { name: 'No clear winner yet' });
    expect(within(verdict).getByText('Chance to Beat')).toBeTruthy();
  });

  it('says when no goal is measured', async () => {
    stubApi({ ...SIGNED_IN, [RESULTS_KEY]: { data: results(RUNNING.id, []) } });
    renderApp(experimentPath(RUNNING.id));
    expect(await screen.findByRole('heading', { name: 'No goal to measure' })).toBeTruthy();
  });
});
