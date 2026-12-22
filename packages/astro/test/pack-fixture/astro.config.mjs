import node from '@astrojs/node';
import damascus from '@damascus/astro';
import { defineConfig } from 'astro/config';

export default defineConfig({
  adapter: node({ mode: 'standalone' }),
  // Nothing listens on port 9: the page must still render, showing control.
  integrations: [damascus({ site: 'site_abcdefghijklmnopqrst', endpoint: 'http://127.0.0.1:9' })],
});
