import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SIGNED_IN, stubApi } from './support/api';
import { NOW, RUNNING, SITE } from './support/fixtures';
import { renderApp } from './support/render';

describe('experiment page', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens from the list, with its status and traffic split', async () => {
    stubApi(SIGNED_IN);
    const { router, user } = renderApp(`/sites/${SITE.id}`);
    await user.click(await screen.findByRole('link', { name: 'Homepage A/A check' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Homepage A/A check' }),
    ).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/sites/${SITE.id}/experiments/${RUNNING.id}`);
    expect(screen.getByText('Running · Day 2')).toBeTruthy();
    expect(screen.getByText('/ · 100% of visitors · started Dec 22')).toBeTruthy();
    const split = screen.getByRole('region', { name: 'Traffic Split' });
    expect(within(split).getByText('Control 50%')).toBeTruthy();
    expect(within(split).getByText('Variant B 50%')).toBeTruthy();
  });

  it('goes back to the list', async () => {
    stubApi(SIGNED_IN);
    const { router, user } = renderApp(`/sites/${SITE.id}/experiments/${RUNNING.id}`);
    await user.click(await screen.findByRole('link', { name: 'All Experiments' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'All Experiments' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/sites/${SITE.id}`);
  });

  it('says so when the experiment is not on the site', async () => {
    stubApi(SIGNED_IN);
    renderApp(`/sites/${SITE.id}/experiments/exp_missing`);
    expect(await screen.findByRole('heading', { name: 'Nothing at this address' })).toBeTruthy();
    // The sidebar stays, so the way back is one click.
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
  });
});
