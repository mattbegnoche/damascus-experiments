// Packs @damascus/astro the way it ships, installs the tarball into a fresh Astro site with npm,
// builds the site and serves its test page: proof the package works outside this workspace.
// Set PACK_CHECK_DIR to choose the working folder; it defaults to a new temporary one.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const PORT = '4399';
const ASTRO = '7.5.2';
const NODE_ADAPTER = '11.2.1';

const packageDir = fileURLToPath(new URL('..', import.meta.url));
const fixtureDir = fileURLToPath(new URL('../test/pack-fixture', import.meta.url));
const workDir = process.env.PACK_CHECK_DIR ?? mkdtempSync(join(tmpdir(), 'damascus-pack-'));
const siteDir = join(workDir, 'site');

const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit' });

function check(condition, message) {
  if (!condition) {
    throw new Error(`pack check failed: ${message}`);
  }
  console.log(`  ✓ ${message}`);
}

async function fetchPage(url) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(url);
      return { status: response.status, html: await response.text() };
    } catch {
      await sleep(200);
    }
  }
  throw new Error(`pack check failed: ${url} never answered`);
}

mkdirSync(workDir, { recursive: true });
rmSync(siteDir, { recursive: true, force: true });
for (const name of readdirSync(workDir).filter((file) => file.endsWith('.tgz'))) {
  rmSync(join(workDir, name));
}
run('pnpm', ['build'], packageDir);
run('pnpm', ['pack', '--pack-destination', workDir], packageDir);
const tarball = readdirSync(workDir).find((file) => file.endsWith('.tgz'));
cpSync(fixtureDir, siteDir, { recursive: true });
const dependencies = {
  astro: ASTRO,
  '@astrojs/node': NODE_ADAPTER,
  '@damascus/astro': `file:../${tarball}`,
};
writeFileSync(
  join(siteDir, 'package.json'),
  `${JSON.stringify({ name: 'damascus-pack-check', private: true, type: 'module', dependencies }, null, 2)}\n`,
);
run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error'], siteDir);
run('npx', ['astro', 'build'], siteDir);

const server = spawn('node', ['dist/server/entry.mjs'], {
  cwd: siteDir,
  env: { ...process.env, HOST: '127.0.0.1', PORT },
  stdio: 'ignore',
});
try {
  const { status, html } = await fetchPage(`http://127.0.0.1:${PORT}/`);
  console.log(`Served ${siteDir}:`);
  check(status === 200, 'the test page renders while the Worker is unreachable');
  check(html.includes('<h1>Control headline</h1>'), 'it shows control');
  check(
    !html.includes('Bold headline') && !html.includes('@dx-variant'),
    'no other variant is in the page',
  );
  check(
    /<script type="module" src="\/_astro\/[^"]+\.js"><\/script>/.test(html),
    'the browser runtime is on the page',
  );
} finally {
  server.kill();
}
