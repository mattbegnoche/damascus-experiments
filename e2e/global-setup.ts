import { randomBytes } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { seedDemo } from '../packages/edge/scripts/seed.mjs';
import { API_TOKEN_VARIABLE, ASTRO_URL, EXPERIMENT_ID_VARIABLE, NEXT_URL, WORKER_URL } from './env';
import type { Service } from './processes';
import { run, serve } from './processes';

const fromRoot = (path: string): string => fileURLToPath(new URL(`../${path}`, import.meta.url));

const EDGE = fromRoot('packages/edge');
const WEB = fromRoot('apps/web');
const ASTRO_SITE = fromRoot('examples/astro-site');
const NEXT_SITE = fromRoot('examples/next-site');
/** Wrangler's local D1, KV and secrets for this run, inside the gitignored .wrangler folder. */
const STATE = `${EDGE}/.wrangler/e2e`;
const SECRETS = `${STATE}/.env`;
const WRANGLER = `${EDGE}/node_modules/.bin/wrangler`;

const portOf = (url: string): string => new URL(url).port;

async function startWorker(token: string): Promise<Service> {
  await rm(STATE, { recursive: true, force: true });
  await mkdir(STATE, { recursive: true });
  await writeFile(SECRETS, `API_TOKEN=${token}\n`, { mode: 0o600 });
  const options = { cwd: EDGE, env: { WRANGLER_SEND_METRICS: 'false' } };
  // The Worker serves the web app's build, and won't start without it.
  await run('pnpm', ['build'], { cwd: WEB });
  await run(
    WRANGLER,
    ['d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', STATE],
    options,
  );
  return serve(
    WRANGLER,
    [
      'dev',
      ...['--ip', '127.0.0.1', '--port', portOf(WORKER_URL)],
      ...['--persist-to', STATE, '--env-file', SECRETS],
      '--show-interactive-dev-session=false',
    ],
    { ...options, readyUrl: `${WORKER_URL}/health` },
  );
}

/**
 * Starts a fresh local Worker, seeds the demo test, builds both examples with
 * its site key and serves them. Returns the teardown that stops all of it.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  const token = randomBytes(32).toString('base64url');
  const services: Service[] = [];
  const stopAll = async (): Promise<void> => {
    await Promise.all(services.map((service) => service.stop()));
  };
  try {
    services.push(await startWorker(token));
    const demo = await seedDemo({ endpoint: WORKER_URL, token });
    const env = { DAMASCUS_SITE_KEY: demo.siteId, DAMASCUS_URL: WORKER_URL };
    await Promise.all([
      run('pnpm', ['build'], { cwd: ASTRO_SITE, env }),
      run('pnpm', ['build'], { cwd: NEXT_SITE, env }),
    ]);
    services.push(
      await serve('node', ['dist/server/entry.mjs'], {
        cwd: ASTRO_SITE,
        env: { ...env, HOST: '127.0.0.1', PORT: portOf(ASTRO_URL) },
        readyUrl: `${ASTRO_URL}/static`,
      }),
      await serve(
        `${NEXT_SITE}/node_modules/.bin/next`,
        ['start', '--hostname', '127.0.0.1', '--port', portOf(NEXT_URL)],
        { cwd: NEXT_SITE, env, readyUrl: `${NEXT_URL}/static` },
      ),
    );
    process.env[EXPERIMENT_ID_VARIABLE] = demo.experimentId;
    process.env[API_TOKEN_VARIABLE] = token;
  } catch (error) {
    await stopAll();
    throw error;
  }
  return stopAll;
}
