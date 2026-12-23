import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SIGNED_IN, SIGNED_OUT, stubApi } from './support/api';
import { SITE } from './support/fixtures';
import { renderApp } from './support/render';

describe('the app around the pages', () => {
  it('shows a page for an address that leads nowhere', async () => {
    stubApi(SIGNED_OUT);
    const { user, router } = renderApp('/no-such-page');
    expect(await screen.findByRole('heading', { name: 'Nothing at this address' })).toBeTruthy();
    await user.click(screen.getByRole('link', { name: 'Go to Experiments' }));
    // Signed out, so the way in is the sign-in page.
    expect(await screen.findByRole('heading', { name: 'Sign in to Damascus' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/sign-in');
  });

  it("says so when the Worker can't be reached", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    renderApp(`/sites/${SITE.id}`);
    expect(await screen.findByRole('heading', { name: "This page didn't load" })).toBeTruthy();
    expect(screen.getByText(/Couldn't reach your Worker/)).toBeTruthy();
  });

  it('keeps a visitor signed in when signing out fails', async () => {
    stubApi({
      ...SIGNED_IN,
      'DELETE /api/session': {
        status: 500,
        error: { code: 'internal', message: 'Something went wrong' },
      },
    });
    const { router, user } = renderApp(`/sites/${SITE.id}`);
    await user.click(await screen.findByRole('button', { name: 'Sign Out' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      "Couldn't sign out: Something went wrong",
    );
    expect(router.state.location.pathname).toBe(`/sites/${SITE.id}`);
  });
});
