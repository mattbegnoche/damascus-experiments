import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SIGNED_IN, stubApi } from './support/api';
import { SITE } from './support/fixtures';
import { renderApp } from './support/render';

describe('sidebar', () => {
  it('shows the site as a card with its domain and platform', async () => {
    stubApi(SIGNED_IN);
    renderApp(`/sites/${SITE.id}`);
    const picker = await screen.findByLabelText('Site');
    const card = within(picker.parentElement as HTMLElement);
    expect(card.getByText('Portfolio')).toBeTruthy();
    expect(card.getByText('mattbegnoche.com · Astro')).toBeTruthy();
    expect(card.getByText('PO')).toBeTruthy();
  });

  it('groups the pages under headings', async () => {
    stubApi(SIGNED_IN);
    renderApp(`/sites/${SITE.id}`);
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('heading', { name: 'Experiments' })).toBeTruthy();
  });

  it('says the Worker is online, with its version', async () => {
    stubApi({ ...SIGNED_IN, 'GET /health': { data: { version: '0.1.0' } } });
    renderApp(`/sites/${SITE.id}`);
    expect(await screen.findByText('Worker online')).toBeTruthy();
    expect(screen.getByText('Cloudflare · version 0.1.0')).toBeTruthy();
  });

  it("says when the Worker doesn't answer", async () => {
    stubApi({
      ...SIGNED_IN,
      'GET /health': { status: 503, error: { code: 'unavailable', message: 'Down' } },
    });
    renderApp(`/sites/${SITE.id}`);
    expect(await screen.findByText('Worker unreachable')).toBeTruthy();
    expect(screen.getByText('Checking again every minute')).toBeTruthy();
  });
});
