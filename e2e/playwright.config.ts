import { defineConfig, devices } from '@playwright/test';
import { ASTRO_URL, NEXT_URL, WORKER_URL } from './env';

// The desktop presets send ordinary browser user agents. The headless defaults
// say "HeadlessChrome", which Damascus treats as a bot and leaves out of tests.
const chromium = devices['Desktop Chrome'];
const webkit = devices['Desktop Safari'];

// The SDK checks run against each example; the web app's run against the
// Worker, which serves it.
const EXAMPLE_SPEC = 'experiment.spec.ts';
const WEB_APP_SPEC = 'web-app.spec.ts';

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  globalSetup: './global-setup.ts',
  // Setup builds both examples, so allow it time.
  globalTimeout: 15 * 60_000,
  // One worker: every test adds to the same experiment's results.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'astro-chromium', testMatch: EXAMPLE_SPEC, use: { ...chromium, baseURL: ASTRO_URL } },
    { name: 'astro-webkit', testMatch: EXAMPLE_SPEC, use: { ...webkit, baseURL: ASTRO_URL } },
    { name: 'next-chromium', testMatch: EXAMPLE_SPEC, use: { ...chromium, baseURL: NEXT_URL } },
    { name: 'next-webkit', testMatch: EXAMPLE_SPEC, use: { ...webkit, baseURL: NEXT_URL } },
    { name: 'web-chromium', testMatch: WEB_APP_SPEC, use: { ...chromium, baseURL: WORKER_URL } },
    { name: 'web-webkit', testMatch: WEB_APP_SPEC, use: { ...webkit, baseURL: WORKER_URL } },
  ],
});
