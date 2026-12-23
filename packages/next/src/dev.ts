import type { Logger } from '@damascus/core/server';
import { consoleLogger } from '@damascus/core/server';

/** True under `next dev`. */
export function isDevelopment(): boolean {
  return process.env.NODE_ENV === 'development';
}

/** Setup mistakes are explained in `next dev` and stay quiet in production. */
export function devLogger(): Logger | undefined {
  return isDevelopment() ? consoleLogger : undefined;
}
