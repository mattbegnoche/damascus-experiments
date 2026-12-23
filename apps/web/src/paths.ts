/** Stands in for this app's origin when checking where a path leads. */
const APP_ORIGIN = 'https://app.invalid';
/**
 * A path from the root, in plain URL characters only. Whitespace and control
 * characters are out, because browsers drop them while parsing, so `/\t/x`
 * would become `//x`, another host.
 */
const PATH_PATTERN = /^\/(?![/\\])[\w\-.~!$&'()*+,;=:@%/?#]*$/;
export const SIGN_IN_PATH = '/sign-in';

/**
 * A path inside this app to return to after signing in, as resolved; undefined
 * for anything else. Dot segments can collapse a path to one that starts with
 * `//`, which reads as another host, so the resolved path is checked again.
 */
export function safeRedirect(value: unknown): string | undefined {
  if (typeof value !== 'string' || !PATH_PATTERN.test(value)) {
    return undefined;
  }
  const url = new URL(value, APP_ORIGIN);
  if (url.origin !== APP_ORIGIN || url.pathname.startsWith('//') || url.pathname === SIGN_IN_PATH) {
    return undefined;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
