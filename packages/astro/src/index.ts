import type { AstroIntegration } from 'astro';
import { configModule } from './config-module';
import type { DamascusOptions } from './options';
import { resolveOptions } from './options';

export type { DamascusLocals } from './locals';
export type { DamascusOptions, ResolvedOptions } from './options';

/** Types `Astro.locals.damascus` in the site's own code. */
const LOCALS_TYPES = `declare namespace App {
  interface Locals {
    /** Set by the Damascus middleware on pages rendered on demand. */
    damascus?: import('@damascus/astro').DamascusLocals;
  }
}
`;

/**
 * Adds Damascus to an Astro site: middleware that picks each visitor's
 * variants on pages rendered on demand, and the browser runtime that counts
 * exposures and conversions on every page.
 */
export default function damascus(options: DamascusOptions = {}): AstroIntegration {
  return {
    name: '@damascus/astro',
    hooks: {
      'astro:config:setup': ({ command, addMiddleware, injectScript, updateConfig }) => {
        const resolved = resolveOptions(options);
        const config = { ...resolved, isDev: command === 'dev' };
        updateConfig({ vite: { plugins: [configModule(config)] } });
        addMiddleware({ entrypoint: '@damascus/astro/middleware', order: 'pre' });
        injectScript(
          'page',
          `import { start } from '@damascus/astro/client';\nstart(${JSON.stringify(resolved)});`,
        );
      },
      'astro:config:done': ({ injectTypes }) => {
        injectTypes({ filename: 'locals.d.ts', content: LOCALS_TYPES });
      },
    },
  };
}
