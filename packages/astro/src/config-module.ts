import type { ResolvedOptions } from './options';

export const CONFIG_MODULE_ID = 'virtual:damascus/config';
const RESOLVED_ID = `\0${CONFIG_MODULE_ID}`;

export interface ConfigModulePlugin {
  readonly name: string;
  readonly resolveId: (id: string) => string | undefined;
  readonly load: (id: string) => string | undefined;
}

/** A Vite plugin that hands the resolved options to the middleware as `virtual:damascus/config`. */
export function configModule(options: ResolvedOptions): ConfigModulePlugin {
  return {
    name: 'damascus:config',
    resolveId: (id) => (id === CONFIG_MODULE_ID ? RESOLVED_ID : undefined),
    load: (id) => (id === RESOLVED_ID ? `export default ${JSON.stringify(options)};` : undefined),
  };
}
