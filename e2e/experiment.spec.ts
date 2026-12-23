import type { APIRequestContext, Page, Request } from '@playwright/test';
import { test as base, expect } from '@playwright/test';
import { API_TOKEN_VARIABLE, EXPERIMENT_ID_VARIABLE, WORKER_URL } from './env';

const HEADLINES = {
  a: 'Furniture built to outlast trends',
  b: 'Solid wood, delivered in two weeks',
} as const;
type VariantKey = keyof typeof HEADLINES;
const VARIANT_KEYS = Object.keys(HEADLINES) as VariantKey[];

/** A year, first-party, readable by the browser runtime; no Secure flag over plain HTTP. */
const VISITOR_COOKIE = /^dx_vid=[A-Za-z0-9_-]{16,64}; Path=\/; Max-Age=31536000; SameSite=Lax$/;
/** The browser runtime holds events this long before it sends a batch. */
const FLUSH_MS = 1_000;
const NEW_VISITORS = 200;
const VISITORS_PER_ROUND = 25;
/**
 * The demo site asks visitors from the EU, the UK and Switzerland for consent
 * first, and a production server asks anyone whose country it can't tell. So
 * every visitor here comes from the US, by Cloudflare's geo header, unless a
 * test says otherwise.
 */
const FROM_US = { 'cf-ipcountry': 'US' } as const;

interface Batch {
  readonly e: ReadonlyArray<Readonly<Record<string, unknown>>>;
}

interface Results {
  readonly data: {
    readonly goals: ReadonlyArray<{
      readonly key: string;
      readonly analysis: {
        readonly variants: ReadonlyArray<{
          readonly key: string;
          readonly visitors: number;
          readonly conversions: number;
        }>;
      };
    }>;
  };
}

const test = base.extend<{ site: APIRequestContext }>({
  /**
   * A browser tab whose requests to the example site come from the US. Only
   * those: a new header on requests to the Worker would need CORS approval. A
   * route the test adds later wins over this one.
   */
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL ?? '').origin;
    await page.route(
      (url) => url.origin === origin,
      (route) => route.continue({ headers: { ...route.request().headers(), ...FROM_US } }),
    );
    await use(page);
  },
  /** Requests to the example site as a browser would send them, with one cookie jar. */
  site: async ({ playwright, baseURL, userAgent }, use) => {
    const site = await playwright.request.newContext({
      baseURL,
      userAgent,
      extraHTTPHeaders: FROM_US,
    });
    await use(site);
    await site.dispose();
  },
});

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set: run these tests through playwright.config.ts`);
  }
  return value;
}

const isNext = (): boolean => test.info().project.name.startsWith('next');

/** The one variant whose headline is on the page. Fails when there are none, or both. */
function variantIn(html: string): VariantKey {
  const shown = VARIANT_KEYS.filter((key) => html.includes(HEADLINES[key]));
  expect(shown, 'exactly one variant on the page').toHaveLength(1);
  return shown[0] ?? 'a';
}

function isBatch(request: Request): boolean {
  return request.method() === 'POST' && request.url() === `${WORKER_URL}/e`;
}

function eventsIn(request: Request): Batch['e'] {
  return (JSON.parse(request.postData() ?? '{}') as Partial<Batch>).e ?? [];
}

const sending = (type: 'x' | 'c') => (request: Request) =>
  isBatch(request) && eventsIn(request).some((event) => event.t === type);

/** Opens a page and waits until the browser runtime has looked at it (?dx_debug=1 reports it). */
async function open(page: Page, path: string, report = '[damascus] page goals'): Promise<void> {
  const reported = page.waitForEvent('console', (message) => message.text().includes(report));
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}dx_debug=1`);
  await reported;
}

async function conversionsFor(request: APIRequestContext, variant: VariantKey): Promise<number> {
  const id = requireEnv(EXPERIMENT_ID_VARIABLE);
  const response = await request.get(`${WORKER_URL}/api/experiments/${id}/results`, {
    headers: { authorization: `Bearer ${requireEnv(API_TOKEN_VARIABLE)}` },
  });
  expect(response.ok()).toBe(true);
  const { data } = (await response.json()) as Results;
  const goal = data.goals.find((candidate) => candidate.key === 'hero-cta');
  const row = goal?.analysis.variants.find((candidate) => candidate.key === variant);
  expect(row?.visitors, 'the visitor was counted').toBeGreaterThan(0);
  return row?.conversions ?? 0;
}

test('the server sends one variant, marked, with a visitor cookie', async ({ site }) => {
  const response = await site.get('/');
  expect(response.status()).toBe(200);
  const html = await response.text();
  const variant = variantIn(html);
  expect(html.match(/data-dx-exp="homepage-hero"/g)).toHaveLength(1);
  expect(html).toContain(`data-dx-variant="${variant}" data-dx-period="1" data-dx-count`);
  expect(response.headers()['x-dx-variants']).toBe(`homepage-hero=${variant}`);
  const cookies = response
    .headersArray()
    .filter((header) => header.name.toLowerCase() === 'set-cookie')
    .map((header) => header.value);
  expect(cookies).toEqual([expect.stringMatching(VISITOR_COOKIE)]);
});

test('a visitor keeps their variant, and new visitors split about evenly', async ({
  site,
  baseURL,
  userAgent,
}) => {
  const first = variantIn(await (await site.get('/')).text());
  for (const _ of [1, 2, 3]) {
    expect(variantIn(await (await site.get('/')).text())).toBe(first);
  }
  const shown: VariantKey[] = [];
  for (let round = 0; round < NEW_VISITORS / VISITORS_PER_ROUND; round++) {
    const batch = await Promise.all(
      Array.from({ length: VISITORS_PER_ROUND }, async () => {
        const response = await fetch(`${baseURL}/`, {
          headers: { 'user-agent': userAgent ?? '', ...FROM_US },
        });
        return variantIn(await response.text());
      }),
    );
    shown.push(...batch);
  }
  const challengers = shown.filter((variant) => variant === 'b').length;
  // 200 fair coin flips land within 70 to 130 far more often than one run in a million.
  expect(challengers).toBeGreaterThanOrEqual(70);
  expect(challengers).toBeLessThanOrEqual(130);
});

test('?dx_force shows the forced variant and counts nothing', async ({ page }) => {
  const batches: Request[] = [];
  page.on('request', (request) => {
    if (isBatch(request)) {
      batches.push(request);
    }
  });
  await open(page, '/?dx_force=homepage-hero:b');
  await expect(page.getByTestId('headline')).toHaveText(HEADLINES.b);
  const marker = page.locator('[data-dx-exp="homepage-hero"]');
  await expect(marker).toHaveAttribute('data-dx-forced', '');
  await expect(marker).not.toHaveAttribute('data-dx-count');
  await page.waitForTimeout(FLUSH_MS * 2);
  expect(batches).toEqual([]);
});

test('one exposure, a conversion on click, and both in the results', async ({
  page,
  request,
  browserName,
}) => {
  // Wait for the Worker's answers, not just the requests, so the events are stored.
  const exposure = page.waitForResponse((response) => sending('x')(response.request()));
  await page.goto('/');
  const variant = variantIn(await page.content());
  const exposed = await exposure;
  expect(exposed.status()).toBe(204);
  expect(eventsIn(exposed.request())).toEqual([{ t: 'x', k: 'homepage-hero', b: variant, p: 1 }]);

  const before = await conversionsFor(request, variant);
  const conversion = page.waitForResponse((response) => sending('c')(response.request()));
  const button = page.getByRole('button', { name: 'Shop the collection' });
  if (browserName === 'webkit') {
    // Playwright 1.66's WebKit reports <html> covering every element, so a
    // pointer click never lands. Enter fires the same trusted click event.
    await button.press('Enter');
  } else {
    await button.click();
  }
  const converted = await conversion;
  expect(converted.status()).toBe(204);
  expect(eventsIn(converted.request())).toEqual([{ t: 'c', g: 'hero-cta' }]);
  await expect.poll(() => conversionsFor(request, variant)).toBe(before + 1);
});

test('nothing shifts: the page arrives with its variant and keeps it', async ({ page }) => {
  await page.addInitScript(() => {
    const totals = window as unknown as { dxShift: number };
    totals.dxShift = 0;
    if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          totals.dxShift += (entry as unknown as { value: number }).value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    }
  });
  await open(page, '/');
  const variant = variantIn(await page.content());
  await expect(page.locator('[data-dx-exp]')).toHaveCount(1);
  await expect(page.getByTestId('headline')).toHaveCount(1);
  if (isNext()) {
    await expect(page.getByTestId('variant-note')).toHaveText(`useVariant says ${variant}`);
  }
  await page.waitForTimeout(FLUSH_MS);
  await expect(page.getByTestId('headline')).toHaveText(HEADLINES[variant]);

  const canMeasure = await page.evaluate(() =>
    PerformanceObserver.supportedEntryTypes.includes('layout-shift'),
  );
  test.info().annotations.push({
    type: 'layout shift',
    description: canMeasure ? 'measured' : 'this browser does not report layout shifts',
  });
  if (canMeasure) {
    expect(await page.evaluate(() => (window as unknown as { dxShift: number }).dxShift)).toBe(0);
  }
});

test('visitors who must consent first see control, get no cookie and send nothing', async ({
  page,
  context,
  baseURL,
}) => {
  const site = new URL(baseURL ?? '').origin;
  // As if the request came from Germany, where this site asks for consent first.
  await page.route(
    (url) => url.origin === site,
    (route) => route.continue({ headers: { ...route.request().headers(), 'cf-ipcountry': 'DE' } }),
  );
  const toWorker: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith(WORKER_URL)) {
      toWorker.push(request.url());
    }
  });
  await open(page, '/', 'nothing is sent');
  await expect(page.getByTestId('headline')).toHaveText(HEADLINES.a);
  expect((await context.cookies()).map((cookie) => cookie.name)).not.toContain('dx_vid');
  await page.waitForTimeout(FLUSH_MS);
  expect(toWorker).toEqual([]);
});

test('a prerendered page shows control and sets no cookie', async ({ site }) => {
  const response = await site.get('/static');
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(variantIn(html)).toBe('a');
  expect(html).not.toContain('data-dx-count');
  expect(response.headers()['set-cookie']).toBeUndefined();
  expect(response.headers()['x-dx-variants']).toBeUndefined();
});
