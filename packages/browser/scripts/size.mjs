// Fails when the runtime, bundled and minified the way a site's bundler would, passes 3 KB gzipped.
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const LIMIT_BYTES = 3072;

const result = await build({
  entryPoints: [new URL('../src/index.ts', import.meta.url).pathname],
  bundle: true,
  minify: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2020',
  write: false,
});
const code = result.outputFiles[0].contents;
const gzipped = gzipSync(code, { level: 9 }).length;
console.log(
  `@damascus/browser: ${code.length} B minified, ${gzipped} B gzipped (limit ${LIMIT_BYTES} B)`,
);
if (gzipped > LIMIT_BYTES) {
  console.error(`@damascus/browser is ${gzipped - LIMIT_BYTES} B over its size limit.`);
  process.exit(1);
}
