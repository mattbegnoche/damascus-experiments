const DEBUG_PARAM = /[?&]dx_debug=1(?:&|$)/;

/** True when the page URL carries `?dx_debug=1`. */
export function isDebugging(): boolean {
  return DEBUG_PARAM.test(location.search);
}

/**
 * The runtime's only console output, shown with `?dx_debug=1`: what it decided
 * (no visitor ID, consent declined, Global Privacy Control) and what it sent.
 * The runtime never throws into the host page, so its errors surface here too.
 */
export function report(message: string, detail?: unknown): void {
  if (isDebugging()) {
    console.info(`[damascus] ${message}`, detail ?? '');
  }
}
