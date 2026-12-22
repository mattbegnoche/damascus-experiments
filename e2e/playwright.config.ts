import { defineConfig, devices } from '@playwright/test';
import { ASTRO_URL, NEXT_URL } from './env';

// The desktop presets send ordinary browser user agents. The headless defaults
// say "HeadlessChrome", which Damascus treats as a bot and leaves out of tests.
const chromium = devices['Desktop Chrome'];
const webkit = devices['Desktop Safari'];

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
    { name: 'astro-chromium', use: { ...chromium, baseURL: ASTRO_URL } },
    { name: 'astro-webkit', use: { ...webkit, baseURL: ASTRO_URL } },
    { name: 'next-chromium', use: { ...chromium, baseURL: NEXT_URL } },
    { name: 'next-webkit', use: { ...webkit, baseURL: NEXT_URL } },
  ],
});
