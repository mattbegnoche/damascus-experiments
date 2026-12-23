/**
 * Seeds a running Worker with a demo: a localhost site, a click goal and a
 * running 50/50 test on the home page, as the example apps expect.
 *
 *   pnpm --filter @damascus/edge dev     # in one terminal
 *   pnpm --filter @damascus/edge seed    # in another
 *
 * Reads API_TOKEN from the environment or from .dev.vars, and the Worker URL
 * from DAMASCUS_URL (default http://127.0.0.1:8787). The end-to-end tests
 * import seedDemo() to set up the same test.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * @typedef {object} DemoTest
 * @property {string} siteId The site key, for DAMASCUS_SITE_KEY.
 * @property {string} goalId
 * @property {string} experimentId
 */

/**
 * @param {{ endpoint: string, token: string }} options
 * @returns {Promise<DemoTest>}
 */
export async function seedDemo({ endpoint, token }) {
  /**
   * @param {string} method
   * @param {string} path
   * @param {unknown} [body]
   * @returns {Promise<{ id: string }>}
   */
  async function call(method, path, body) {
    const response = await fetch(`${endpoint}${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const reply = await response.json().catch(() => null);
    if (!response.ok || !reply?.ok) {
      const detail = JSON.stringify(reply?.error ?? reply);
      throw new Error(`${method} ${path} answered ${response.status}: ${detail}`);
    }
    return reply.data;
  }

  const workspace = await call('POST', '/api/workspaces', { name: 'Demo' });
  const site = await call('POST', '/api/sites', {
    workspaceId: workspace.id,
    name: 'Demo site',
    domain: 'localhost',
    platform: 'astro',
    // Visitors from the EU, the UK and Switzerland see control until they consent.
    settings: { consent: 'eu', gpc: true, excludeBots: true },
  });
  const goal = await call('POST', `/api/sites/${site.id}/goals`, {
    key: 'hero-cta',
    name: 'Hero button click',
    type: 'click',
    settings: {},
  });
  const experiment = await call('POST', `/api/sites/${site.id}/experiments`, {
    key: 'homepage-hero',
    name: 'Homepage hero',
    page: { match: 'exact', path: '/', ignoreQuery: true },
    variants: [
      { key: 'a', name: 'Built to last', weight: 50 },
      { key: 'b', name: 'Delivered in two weeks', weight: 50 },
    ],
    primaryGoal: 'hero-cta',
  });
  await call('POST', `/api/experiments/${experiment.id}/launch`);
  return { siteId: site.id, goalId: goal.id, experimentId: experiment.id };
}

/** @returns {string | undefined} */
function readToken() {
  if (process.env.API_TOKEN) {
    return process.env.API_TOKEN;
  }
  const devVars = fileURLToPath(new URL('../.dev.vars', import.meta.url));
  if (!existsSync(devVars)) {
    return undefined;
  }
  const line = readFileSync(devVars, 'utf8')
    .split('\n')
    .find((entry) => entry.startsWith('API_TOKEN='));
  return line
    ?.slice('API_TOKEN='.length)
    .trim()
    .replace(/^"(.*)"$/, '$1');
}

async function main() {
  const endpoint = (process.env.DAMASCUS_URL ?? 'http://127.0.0.1:8787').replace(/\/+$/, '');
  const token = readToken();
  if (!token) {
    process.stderr.write(
      'Set API_TOKEN, or put it in packages/edge/.dev.vars (see .dev.vars.example).\n',
    );
    process.exitCode = 1;
    return;
  }
  const { siteId } = await seedDemo({ endpoint, token });
  process.stdout.write(
    [
      `Seeded a running test, homepage-hero, on ${endpoint}.`,
      'Put these in examples/astro-site/.env and examples/next-site/.env.local:',
      '',
      `DAMASCUS_SITE_KEY=${siteId}`,
      `DAMASCUS_URL=${endpoint}`,
      '',
    ].join('\n'),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
