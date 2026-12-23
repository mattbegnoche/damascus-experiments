import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StubAnswer } from './support/api';
import { SIGNED_IN, sentBodies, stubApi, UNAUTHORIZED } from './support/api';
import { EXPIRES_AT, NOW, OTHER_SITE, RUNNING, SITE } from './support/fixtures';
import { renderApp } from './support/render';

const EXPERIMENTS_KEY = `GET /api/sites/${SITE.id}/experiments`;
const RELOAD_WAIT_MS = 3000;

function tableRows(): HTMLElement[] {
  // The first row holds the column headers.
  return within(screen.getByRole('table')).getAllByRole('row').slice(1);
}

describe('experiments list', () => {
  beforeEach(() => {
    // Only the clock: the router and React keep their real timers.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens the first site's experiments and shows each one's state", async () => {
    stubApi(SIGNED_IN);
    const { router } = renderApp('/');
    expect(await screen.findByRole('heading', { name: 'All Experiments' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/sites/${SITE.id}`);
    expect(screen.getByText('Portfolio · mattbegnoche.com on Astro')).toBeTruthy();

    const rows = tableRows();
    expect(rows).toHaveLength(4);
    const running = within(rows[0] as HTMLElement);
    const link = running.getByRole('link', { name: 'Homepage A/A check' });
    expect(link.getAttribute('href')).toBe(`/sites/${SITE.id}/experiments/${RUNNING.id}`);
    expect(running.getByText('homepage-aa')).toBeTruthy();
    expect(running.getByText(/Running/)).toBeTruthy();
    expect(running.getByText(/Day 2/)).toBeTruthy();
    expect(running.getByText('Dec 22')).toBeTruthy();
    expect(within(rows[2] as HTMLElement).getByText('Not launched')).toBeTruthy();
    expect(within(rows[3] as HTMLElement).getByText('Nov 1, 2025')).toBeTruthy();
  });

  it('filters by status from the sidebar, and keeps the filter in the address', async () => {
    stubApi(SIGNED_IN);
    const { router, user } = renderApp(`/sites/${SITE.id}`);
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: /^All Experiments\s*4$/ })).toBeTruthy();
    await user.click(within(nav).getByRole('link', { name: /^Running\s*2$/ }));
    expect(await screen.findByRole('heading', { name: 'Running' })).toBeTruthy();
    expect(router.state.location.search).toEqual({ status: 'running' });
    expect(tableRows()).toHaveLength(2);
    expect(within(nav).queryByRole('link', { name: /^Archived/ })).toBeNull();
  });

  it('switches sites from the picker', async () => {
    stubApi(SIGNED_IN);
    const { router, user } = renderApp(`/sites/${SITE.id}`);
    await user.selectOptions(await screen.findByLabelText('Site'), OTHER_SITE.id);
    expect(await screen.findByRole('heading', { name: 'No experiments yet' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/sites/${OTHER_SITE.id}`);
  });

  it('asks for a first site when there are none', async () => {
    stubApi({ ...SIGNED_IN, 'GET /api/sites': { data: [] } });
    renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Add your first site' })).toBeTruthy();
  });

  it('goes back to sign-in when the session runs out', async () => {
    stubApi({ ...SIGNED_IN, [EXPERIMENTS_KEY]: UNAUTHORIZED });
    const { router } = renderApp(`/sites/${SITE.id}`);
    expect(await screen.findByRole('heading', { name: 'Sign in to Damascus' })).toBeTruthy();
    expect(router.state.location.search).toEqual({ redirect: `/sites/${SITE.id}` });
  });

  it('offers to try again when the Worker fails', async () => {
    let attempts = 0;
    stubApi({
      ...SIGNED_IN,
      [EXPERIMENTS_KEY]: (): StubAnswer => {
        attempts += 1;
        return attempts === 1
          ? { status: 500, error: { code: 'internal', message: 'Something went wrong' } }
          : { data: [RUNNING] };
      },
    });
    const { user } = renderApp(`/sites/${SITE.id}`);
    expect(await screen.findByRole('heading', { name: "This page didn't load" })).toBeTruthy();
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Try Again' }));
    // The router shows its loading state for at least half a second, so it never flashes.
    expect(
      await screen.findByRole('link', { name: 'Homepage A/A check' }, { timeout: RELOAD_WAIT_MS }),
    ).toBeTruthy();
  });

  it('says when a site has no experiments in a filter', async () => {
    stubApi(SIGNED_IN);
    renderApp(`/sites/${SITE.id}?status=archived`);
    expect(await screen.findByRole('heading', { name: 'Archived' })).toBeTruthy();
    expect(screen.getByText('No archived experiments on this site.')).toBeTruthy();
  });

  it('signs out', async () => {
    let isSignedIn = true;
    const fetchMock = stubApi({
      ...SIGNED_IN,
      'GET /api/session': (): StubAnswer =>
        isSignedIn ? { data: { signedIn: true, expiresAt: EXPIRES_AT } } : UNAUTHORIZED,
      'DELETE /api/session': (): StubAnswer => {
        isSignedIn = false;
        return { data: { signedIn: false } };
      },
    });
    const { router, user } = renderApp(`/sites/${SITE.id}`);
    await user.click(await screen.findByRole('button', { name: 'Sign Out' }));
    expect(await screen.findByRole('heading', { name: 'Sign in to Damascus' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/sign-in');
    expect(sentBodies(fetchMock, 'DELETE /api/session')).toHaveLength(1);
  });
});
