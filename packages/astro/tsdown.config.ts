import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    middleware: 'src/middleware.ts',
    client: 'src/client.ts',
    runtime: 'src/runtime.ts',
  },
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  // Core and browser types ship inline too, so declarations come from a program that includes them.
  dts: { tsconfig: 'tsconfig.build.json' },
  clean: true,
  deps: {
    // Core and the browser runtime aren't published on their own, so they ship inside.
    alwaysBundle: [/^@damascus\//],
    neverBundle: ['astro', /^astro:/, 'virtual:damascus/config', 'zod', 'isbot'],
  },
});
