/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// Astro's Vite setup compiles the .astro fixtures for the container tests.
export default getViteConfig(
  {
    test: {
      include: ['test/**/*.test.ts'],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.ts'],
        // The middleware entry only wires the virtual config module to createMiddleware.
        exclude: ['src/middleware.ts', 'src/**/*.d.ts'],
        thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
      },
    },
    // No pages directory here; keep Astro from warning about it on every run.
  },
  { logLevel: 'error' },
);
