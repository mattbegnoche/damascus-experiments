import type { BrowserContext, Cookie, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { API_TOKEN_VARIABLE, EXPERIMENT_ID_VARIABLE } from './env';

/** Over plain HTTP the session cookie goes without the __Host- prefix, which needs Secure. */
const SESSION_COOKIE = 'dx_session';
const SESSION_SECONDS = 7 * 24 * 60 * 60;
/** Slack for the time between the Worker setting the cookie and the test reading it. */
const CLOCK_SLACK_SECONDS = 60;

// Links and buttons are pressed with Enter, which fires the same trusted click:
// Playwright 1.66's WebKit sometimes reports <html> covering every element, so
// a pointer click never lands.

/** A value the global setup left in the environment for the tests. */
function fromSetup(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} isn't set: run the suite with its global setup`);
  }
  return value;
}

async function signIn(page: Page, token: string): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Sign in to Damascus' })).toBeVisible();
  await page.getByLabel('API Token').fill(token);
  await page.getByRole('button', { name: 'Sign In' }).press('Enter');
}

async function sessionCookie(context: BrowserContext): Promise<Cookie | undefined> {
  return (await context.cookies()).find((cookie) => cookie.name === SESSION_COOKIE);
}

test('serves the app with its security headers, and asks for the token first', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  const headers = response?.headers() ?? {};
  expect(headers['content-security-policy']).toContain("default-src 'self'");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-content-type-options']).toBe('nosniff');
  await expect(page).toHaveURL(/\/sign-in\?redirect=/);
  await expect(page.getByRole('heading', { name: 'Sign in to Damascus' })).toBeVisible();
});

test("turns away a token that isn't this Worker's", async ({ page, context }) => {
  await page.goto('/sign-in');
  await signIn(page, 'not-the-token-0123456789abcdefghijklmnop');
  await expect(page.getByText("That isn't this Worker's API token.")).toBeVisible();
  expect(await sessionCookie(context)).toBeUndefined();
});

test('signs in, shows the results, and signs out', async ({ page, context }) => {
  const token = fromSetup(API_TOKEN_VARIABLE);
  await page.goto('/');
  await signIn(page, token);

  // The token is swapped for a session cookie that scripts can't read.
  await expect(page.getByRole('heading', { name: 'All Experiments', level: 1 })).toBeVisible();
  const cookie = await sessionCookie(context);
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Strict', secure: false, path: '/' });
  expect(cookie?.expires).toBeGreaterThan(
    Date.now() / 1000 + SESSION_SECONDS - CLOCK_SLACK_SECONDS,
  );

  await page
    .getByRole('table', { name: 'All Experiments on localhost' })
    .getByRole('link', { name: 'Homepage hero' })
    .press('Enter');
  await expect(page).toHaveURL(new RegExp(`/experiments/${fromSetup(EXPERIMENT_ID_VARIABLE)}$`));
  await expect(page.getByRole('heading', { name: 'Homepage hero', level: 1 })).toBeVisible();
  const variants = page.getByRole('table', { name: 'Variants' });
  await expect(variants.getByRole('rowheader', { name: /^Control/ })).toBeVisible();
  await expect(variants.getByRole('rowheader', { name: /^Variant B/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Minimums' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Health' })).toBeVisible();

  // The session outlives a reload.
  const resultsUrl = page.url();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Homepage hero', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Sign Out' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Sign in to Damascus' })).toBeVisible();
  expect(await sessionCookie(context)).toBeUndefined();

  // Signed out, a results link asks for the token, then opens the page it named.
  await page.goto(resultsUrl);
  await signIn(page, token);
  await expect(page).toHaveURL(resultsUrl);
  await expect(page.getByRole('heading', { name: 'Homepage hero', level: 1 })).toBeVisible();
});
