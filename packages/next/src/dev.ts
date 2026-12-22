import type { Logger } from '@damascus/core/server';
import { consoleLogger } from '@damascus/core/server';

/** Setup mistakes are explained in `next dev` and stay quiet in production. */
export function devLogger(): Logger | undefined {
  return process.env.NODE_ENV === 'development' ? consoleLogger : undefined;
}
