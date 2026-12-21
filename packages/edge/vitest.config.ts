import path from 'node:path';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

/** A synthetic token for tests only; real deployments use `wrangler secret put API_TOKEN`. */
const TEST_API_TOKEN = 'test-token-0123456789abcdefghijklmnop';

// wrangler.jsonc declares API_TOKEN as a required secret, and the plugin warns once per test
// file when no .dev.vars, .env or environment variable provides it. Tests supply it as a
// binding below (which takes precedence), so hand the startup check the same value.
process.env.API_TOKEN ??= TEST_API_TOKEN;

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          API_TOKEN: TEST_API_TOKEN,
          TEST_MIGRATIONS: await readD1Migrations(path.join(import.meta.dirname, 'migrations')),
        },
      },
    })),
  ],
  test: {
    include: ['test/**/*.test.ts'],
    setupFiles: ['./test/apply-migrations.ts'],
    coverage: {
      provider: 'istanbul',
      include: ['src/**/*.ts'],
      exclude: ['src/index.ts'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
