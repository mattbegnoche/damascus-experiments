/** Where an end-to-end run serves the Worker and the examples. Move a port with E2E_*_PORT. */
function localUrl(portVariable: string, fallback: number): string {
  return `http://127.0.0.1:${process.env[portVariable] ?? fallback}`;
}

export const WORKER_URL = localUrl('E2E_WORKER_PORT', 8799);
export const ASTRO_URL = localUrl('E2E_ASTRO_PORT', 4398);
export const NEXT_URL = localUrl('E2E_NEXT_PORT', 3098);

/** Set by the global setup for the tests: the seeded experiment and the run's API token. */
export const EXPERIMENT_ID_VARIABLE = 'E2E_EXPERIMENT_ID';
export const API_TOKEN_VARIABLE = 'E2E_API_TOKEN';
