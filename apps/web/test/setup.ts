import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Dates show in the visitor's time zone; tests pin one so they pass anywhere.
process.env.TZ = 'UTC';

// Vitest runs without globals, so Testing Library can't register its own cleanup.
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
