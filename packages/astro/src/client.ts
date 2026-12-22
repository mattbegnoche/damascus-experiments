import type { InitOptions } from '@damascus/browser';
import { init, scan } from '@damascus/browser';

export type { ConvertOptions, InitOptions } from '@damascus/browser';
export { consent, convert } from '@damascus/browser';

let isListening = false;

/**
 * Starts the browser runtime. The integration's page script calls it on every
 * full page load; with <ClientRouter />, each later navigation is counted on
 * `astro:after-swap`, which fires once the new page and its URL are in place.
 */
export function start(options: InitOptions): void {
  init(options);
  if (!isListening) {
    isListening = true;
    document.addEventListener('astro:after-swap', () => scan());
  }
}
