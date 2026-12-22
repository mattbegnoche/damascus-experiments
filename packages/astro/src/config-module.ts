import type { ResolvedOptions } from './options';

export const CONFIG_MODULE_ID = 'virtual:damascus/config';
const RESOLVED_ID = `\0${CONFIG_MODULE_ID}`;

/** What the middleware reads from `virtual:damascus/config`. */
export interface MiddlewareConfig extends ResolvedOptions {
  /** True under `astro dev`, where no host tells the site a visitor's country. */
  readonly isDev: boolean;
}

export interface ConfigModulePlugin {
  readonly name: string;
  readonly resolveId: (id: string) => string | undefined;
  readonly load: (id: string) => string | undefined;
}

/** A Vite plugin that hands the middleware its config as `virtual:damascus/config`. */
export function configModule(config: MiddlewareConfig): ConfigModulePlugin {
  return {
    name: 'damascus:config',
    resolveId: (id) => (id === CONFIG_MODULE_ID ? RESOLVED_ID : undefined),
    load: (id) => (id === RESOLVED_ID ? `export default ${JSON.stringify(config)};` : undefined),
  };
}
