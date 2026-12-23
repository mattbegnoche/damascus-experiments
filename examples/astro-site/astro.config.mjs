import { existsSync } from 'node:fs';
import node from '@astrojs/node';
import damascus from '@damascus/astro';
import { defineConfig } from 'astro/config';

// damascus() reads DAMASCUS_SITE_KEY and DAMASCUS_URL. For `astro dev`, put
// them in .env (see .env.example); the environment wins over the file.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default defineConfig({
  adapter: node({ mode: 'standalone' }),
  integrations: [damascus()],
});
