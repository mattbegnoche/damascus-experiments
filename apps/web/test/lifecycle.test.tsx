import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Experiment } from '../src/api/schemas';
import { SIGNED_IN, type StubRoutes, sentBodies, stubApi, UNAUTHORIZED } from './support/api';
import { COMPLETED, DRAFT, EXPERIMENTS, NOW, PAUSED, RUNNING, SITE } from './support/fixtures';
import { renderApp } from './support/render';
import { analysis, goalResult, results, variantResult } from './support/results';
import { fakeWorker } from './support/worker';

const NOW_ISO = new Date(NOW).toISOString();
const PRIMARY = { key: 'view-all-works', name: 'View All Click', isPrimary: true } as const;

/** Ended without a winner, from paused. */
const ARCHIVED: Experiment = {
  ...PAUSED,
  id: 'exp_archived',
  key: 'old-hero',
  name: 'Old hero',
  status: 'archived',
  endedAt: '2026-12-20T10:00:00.000Z',
};

/** Right after launch, nobody has seen the test yet. */
const UNSEEN = analysis({
  variants: [
    variantResult({ key: 'a', visitors: 0, conversions: 0, rate: null }),
    variantResult({ key: 'b', visitors: 0, conversions: 0, rate: null, chanceToBeatControl: 0.5 }),
  ],
  verdict: { leader: null, chance: 0.5, days: 0, minConversions: 0, daysRemaining: null },
});

/** The page beside the sidebar, whose filters share some words with status badges. */
function page() {
  return within(screen.getByRole('main'));
}

function experimentPath(experimentId: string): string {
  return `/sites/${SITE.id}/experiments/${experimentId}`;
}

function resultsRoute(experimentId: string): StubRoutes {
  return {
    [`GET /api/experiments/${experimentId}/results`]: {
      data: results(experimentId, [goalResult(PRIMARY)]),
    },
  };
}

/** Signed in to a Worker that remembers what the app changes. */
function stubWorker(routes: StubRoutes = {}) {
  return stubApi({
    ...SIGNED_IN,
    ...resultsRoute(PAUSED.id),
    ...resultsRoute(COMPLETED.id),
    ...resultsRoute(ARCHIVED.id),
    ...fakeWorker([...EXPERIMENTS, ARCHIVED], NOW_ISO),
    ...routes,
  });
}

describe('running a test from its page', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('launches a draft, then shows it running and waiting for visitors', async () => {
    const fetchMock = stubWorker({
      [`GET /api/experiments/${DRAFT.id}/results`]: {
        data: results(DRAFT.id, [goalResult({ ...PRIMARY, analysis: UNSEEN })]),
      },
    });
    const { user } = renderApp(experimentPath(DRAFT.id));
    expect(await screen.findByRole('heading', { name: 'Not launched yet' })).toBeTruthy();
    expect(
      screen.getByText(
        "Add the test to your site's code, then launch it here. It starts right away, and you can pause it at any time.",
      ),
    ).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Launch' }));

    expect(await page().findByText('Running · Day 1')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Waiting for visitors' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Launch' })).toBeNull();
    expect(sentBodies(fetchMock, `POST /api/experiments/${DRAFT.id}/launch`)).toEqual([undefined]);
  });

  it('pauses a running test and resumes it', async () => {
    stubWorker();
    const { user } = renderApp(experimentPath(RUNNING.id));

    await user.click(await screen.findByRole('button', { name: 'Pause' }));

    expect(await page().findByText('Paused')).toBeTruthy();
    expect(screen.getByText(/The test is paused, so visitors see control/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Resume' }));

    expect(await page().findByText('Running · Day 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  });

  it('declares the leading variant the winner after asking', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(experimentPath(RUNNING.id));

    await user.click(await screen.findByRole('button', { name: 'Declare Winner…' }));

    const dialog = screen.getByRole('dialog', { name: 'Declare Variant B the Winner' });
    const winner = within(dialog).getByRole('radio', {
      name: 'Variant B',
      description: '84.0% chance to beat control · +20.0%',
    });
    expect(winner).toHaveProperty('checked', true);
    const steps = within(dialog).getByRole('list', { name: 'What Happens Next' });
    expect(
      within(steps)
        .getAllByRole('listitem')
        .map((step) => step.textContent),
    ).toEqual([
      'The test stops counting. Its results stay here.',
      'Every visitor sees Variant B right away.',
      "Ship Variant B in your site's code, then archive the test.",
    ]);
    expect(
      within(dialog).getByText("This can't be undone. To try again, create a new test."),
    ).toBeTruthy();

    await user.click(within(dialog).getByRole('button', { name: 'Declare Winner' }));

    expect(await screen.findByRole('region', { name: 'Variant B won' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(page().getByText('Completed')).toBeTruthy();
    expect(sentBodies(fetchMock, `POST /api/experiments/${RUNNING.id}/winner`)).toEqual([
      { variant: 'b' },
    ]);
  });

  it('keeps control when control is the pick', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(experimentPath(RUNNING.id));
    await user.click(await screen.findByRole('button', { name: 'Declare Winner…' }));

    await user.click(screen.getByRole('radio', { name: 'Control' }));

    const dialog = screen.getByRole('dialog', { name: 'Stop and Keep Control' });
    const steps = within(dialog).getByRole('list', { name: 'What Happens Next' });
    expect(within(steps).getByText('Every visitor sees control again right away.')).toBeTruthy();
    expect(
      within(steps).getByText("Take the test out of your site's code, then archive it."),
    ).toBeTruthy();

    await user.click(within(dialog).getByRole('button', { name: 'Keep Control' }));

    expect(await screen.findByRole('region', { name: 'Control won' })).toBeTruthy();
    expect(sentBodies(fetchMock, `POST /api/experiments/${RUNNING.id}/winner`)).toEqual([
      { variant: 'a' },
    ]);
  });

  it('changes nothing when the winner dialog is cancelled', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(experimentPath(RUNNING.id));
    await user.click(await screen.findByRole('button', { name: 'Declare Winner…' }));

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(page().getByText('Running · Day 2')).toBeTruthy();
    expect(sentBodies(fetchMock, `POST /api/experiments/${RUNNING.id}/winner`)).toEqual([]);
  });

  it('deletes a draft after asking, then goes back to the list', async () => {
    stubWorker();
    const { router, user } = renderApp(experimentPath(DRAFT.id));

    await user.click(await screen.findByRole('button', { name: 'Delete Draft…' }));
    const dialog = screen.getByRole('alertdialog', {
      name: 'Delete the draft “Hero copy”?',
      description: "It was never launched, so no results are lost. This can't be undone.",
    });
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancel' }));
    await user.click(within(dialog).getByRole('button', { name: 'Delete Draft' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'All Experiments' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/sites/${SITE.id}`);
    const table = screen.getByRole('table', { name: 'All Experiments on mattbegnoche.com' });
    expect(within(table).queryByRole('link', { name: 'Hero copy' })).toBeNull();
  });

  it('archives a finished test after asking, once its winner is in the code', async () => {
    const fetchMock = stubWorker();
    const { user } = renderApp(experimentPath(COMPLETED.id));

    await user.click(await screen.findByRole('button', { name: 'Archive…' }));
    const dialog = screen.getByRole('alertdialog', {
      name: 'Archive “CTA color”?',
      description:
        "Do this once Variant B is in your site's code: an archived test is left out of your site's config, so wherever it's still in the code, visitors see control. Its results stay here.",
    });
    await user.click(within(dialog).getByRole('button', { name: 'Archive Test' }));

    expect(await page().findByText('Archived')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Archive…' })).toBeNull();
    expect(sentBodies(fetchMock, `POST /api/experiments/${COMPLETED.id}/archive`)).toHaveLength(1);
  });

  it('says what archiving does when control already won', async () => {
    stubWorker({
      [`GET /api/sites/${SITE.id}/experiments`]: { data: [{ ...COMPLETED, winner: 'a' }] },
    });
    const { user } = renderApp(experimentPath(COMPLETED.id));

    await user.click(await screen.findByRole('button', { name: 'Archive…' }));

    expect(
      screen.getByRole('alertdialog', {
        name: 'Archive “CTA color”?',
        description:
          "Visitors already see control. An archived test is left out of your site's config, and its results stay here.",
      }),
    ).toBeTruthy();
  });

  it('archives a paused test without a winner after asking', async () => {
    stubWorker();
    const { user } = renderApp(experimentPath(PAUSED.id));
    expect(await screen.findByRole('button', { name: 'Resume' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Declare Winner…' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Archive…' }));
    const dialog = screen.getByRole('alertdialog', {
      name: 'Archive “Pricing page layout” without a winner?',
      description:
        "It ends for good, and wherever it's still in your site's code, visitors see control. Its results stay here.",
    });
    await user.click(within(dialog).getByRole('button', { name: 'Archive Test' }));

    expect(await screen.findByRole('region', { name: 'Ended without a winner' })).toBeTruthy();
  });

  it('offers no status to change on an archived test, only its name and hypothesis', async () => {
    stubWorker();
    renderApp(`${experimentPath(ARCHIVED.id)}?tab=results`);

    expect(await screen.findByRole('heading', { level: 1, name: 'Old hero' })).toBeTruthy();
    expect(page().getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Edit Test',
    ]);
  });

  it('says why when the Worker refuses, and keeps the test as it was', async () => {
    const message =
      'A site can serve 20 tests at once, counting paused tests and finished tests whose winner is still shown. Archive finished tests to launch this one.';
    stubWorker({
      [`POST /api/experiments/${DRAFT.id}/launch`]: {
        status: 409,
        error: { code: 'limit_reached', message },
      },
    });
    const { user } = renderApp(experimentPath(DRAFT.id));

    await user.click(await screen.findByRole('button', { name: 'Launch' }));

    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(screen.getByRole('heading', { name: 'Not launched yet' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Launch' })).toHaveProperty('disabled', false);
  });

  it('shows a refusal inside the dialog that asked for it', async () => {
    stubWorker({
      [`POST /api/experiments/${RUNNING.id}/winner`]: {
        status: 409,
        error: {
          code: 'invalid_status',
          message: "Can't declare a winner for a completed experiment",
        },
      },
    });
    const { user } = renderApp(experimentPath(RUNNING.id));
    await user.click(await screen.findByRole('button', { name: 'Declare Winner…' }));
    const dialog = screen.getByRole('dialog', { name: 'Declare Variant B the Winner' });

    await user.click(within(dialog).getByRole('button', { name: 'Declare Winner' }));

    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      "Can't declare a winner for a completed experiment",
    );
  });

  it('goes back to sign-in when the session runs out mid-action', async () => {
    stubWorker({ [`POST /api/experiments/${RUNNING.id}/pause`]: UNAUTHORIZED });
    const { router, user } = renderApp(experimentPath(RUNNING.id));

    await user.click(await screen.findByRole('button', { name: 'Pause' }));

    expect(await screen.findByRole('heading', { name: 'Sign in to Damascus' })).toBeTruthy();
    expect(router.state.location.search).toEqual({ redirect: experimentPath(RUNNING.id) });
  });
});
