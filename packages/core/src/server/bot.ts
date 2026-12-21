import { isbot } from 'isbot';

/**
 * Known bots and crawlers never join a test and never count (Plan 09). A
 * request with no user agent at all is treated as a bot too.
 */
export function isBot(userAgent: string | null | undefined): boolean {
  return !userAgent || isbot(userAgent);
}
