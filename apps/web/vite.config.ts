import { defineConfig } from 'vite';

/** The local Worker that `pnpm --filter @damascus/edge dev` starts. */
const LOCAL_WORKER = 'http://127.0.0.1:8787';

export default defineConfig({
  server: {
    // The same address family as the Worker, so http://127.0.0.1:5173 always answers.
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      // The Worker takes signed-in requests only from its own origin. In
      // production it serves this app itself; here the dev server stands in
      // between, so it presents each API call as coming from the Worker.
      '/api': { target: LOCAL_WORKER, changeOrigin: true, headers: { origin: LOCAL_WORKER } },
      '/health': { target: LOCAL_WORKER, changeOrigin: true },
    },
  },
  build: {
    target: 'es2022',
    rolldownOptions: {
      onwarn(warning, warn) {
        // TanStack Router marks its files "use client" for server frameworks.
        // This app runs only in the browser, so the directive means nothing here.
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE') {
          return;
        }
        warn(warning);
      },
    },
  },
});
