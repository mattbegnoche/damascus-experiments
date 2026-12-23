import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { StubAnswer } from './support/api';
import { SIGNED_IN, SIGNED_OUT, sentBodies, stubApi, UNAUTHORIZED } from './support/api';
import { EXPIRES_AT, SITE, TOKEN } from './support/fixtures';
import { renderApp } from './support/render';

async function submitToken(user: ReturnType<typeof renderApp>['user'], token: string) {
  await user.type(await screen.findByLabelText('API Token'), token);
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
}

describe('signing in', () => {
  it('sends a visitor who is not signed in to the sign-in page, remembering where they were going', async () => {
    stubApi(SIGNED_OUT);
    const { router } = renderApp(`/sites/${SITE.id}?status=running`);
    expect(await screen.findByRole('heading', { name: 'Sign in to Damascus' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/sign-in');
    expect(router.state.location.search).toEqual({ redirect: `/sites/${SITE.id}?status=running` });
  });

  it('swaps the API token for a session and returns to the page first asked for', async () => {
    let isSignedIn = false;
    const fetchMock = stubApi({
      ...SIGNED_IN,
      'GET /api/session': (): StubAnswer =>
        isSignedIn ? { data: { signedIn: true, expiresAt: EXPIRES_AT } } : UNAUTHORIZED,
      'POST /api/session': (): StubAnswer => {
        isSignedIn = true;
        return { data: { expiresAt: EXPIRES_AT } };
      },
    });
    const { router, user } = renderApp(`/sites/${SITE.id}?status=running`);
    await submitToken(user, `  ${TOKEN}  `);
    expect(await screen.findByRole('heading', { name: 'Running' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/sites/${SITE.id}`);
    expect(sentBodies(fetchMock, 'POST /api/session')).toEqual([{ token: TOKEN }]);
  });

  it('explains a wrong token and stays on the page', async () => {
    stubApi({ ...SIGNED_OUT, 'POST /api/session': UNAUTHORIZED });
    const { router, user } = renderApp('/sign-in');
    await submitToken(user, 'not-the-token');
    expect(await screen.findByText("That isn't this Worker's API token.")).toBeTruthy();
    expect(router.state.location.pathname).toBe('/sign-in');
  });

  it('asks a visitor to wait after too many tries', async () => {
    stubApi({
      ...SIGNED_OUT,
      'POST /api/session': {
        status: 429,
        error: { code: 'rate_limited', message: 'Too many requests' },
      },
    });
    const { user } = renderApp('/sign-in');
    await submitToken(user, TOKEN);
    expect(await screen.findByText('Too many tries. Wait a minute, then try again.')).toBeTruthy();
  });

  it('says so when the Worker has no API token yet', async () => {
    stubApi({
      ...SIGNED_OUT,
      'POST /api/session': {
        status: 503,
        error: { code: 'not_configured', message: 'Set an API_TOKEN secret' },
      },
    });
    const { user } = renderApp('/sign-in');
    await submitToken(user, TOKEN);
    expect(await screen.findByText(/has no API token yet/)).toBeTruthy();
  });

  it('asks for the token instead of sending an empty one', async () => {
    const fetchMock = stubApi(SIGNED_OUT);
    const { user } = renderApp('/sign-in');
    await submitToken(user, '   ');
    expect(await screen.findByText('Paste your API token first.')).toBeTruthy();
    expect(sentBodies(fetchMock, 'POST /api/session')).toEqual([]);
  });

  it('puts the cursor back in the field after a failed try', async () => {
    stubApi({ ...SIGNED_OUT, 'POST /api/session': UNAUTHORIZED });
    const { user } = renderApp('/sign-in');
    await submitToken(user, 'not-the-token');
    await screen.findByText("That isn't this Worker's API token.");
    expect(document.activeElement).toBe(screen.getByLabelText('API Token'));
  });

  it('sends a signed-in visitor on from the sign-in page, never off the app', async () => {
    stubApi(SIGNED_IN);
    const { router } = renderApp('/sign-in?redirect=https%3A%2F%2Fevil.example%2F');
    expect(await screen.findByRole('heading', { name: 'All Experiments' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/sites/${SITE.id}`);
  });
});
