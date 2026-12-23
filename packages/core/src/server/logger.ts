/** Where the server helpers report problems that must never break a page. */
export interface Logger {
  warn(message: string, detail?: unknown): void;
}

export const consoleLogger: Logger = {
  warn(message, detail) {
    console.warn(`[damascus] ${message}`, detail ?? '');
  },
};
