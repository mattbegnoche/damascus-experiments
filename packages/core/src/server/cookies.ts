import { VID_PATTERN } from '../patterns';

export const VID_COOKIE = 'dx_vid';
export const CONSENT_COOKIE = 'dx_consent';
/** One year. Set by the site's own server, so Safari keeps it that long (Plan 18). */
export const VID_MAX_AGE_SECONDS = 31_536_000;

function decode(value: string): string {
  const unquoted =
    value.length > 1 && value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value;
  try {
    return decodeURIComponent(unquoted);
  } catch {
    return unquoted;
  }
}

/** Parses a Cookie header. When a name repeats, the first value wins, as browsers send the most specific first. */
export function parseCookies(header: string | null | undefined): Readonly<Record<string, string>> {
  if (!header) {
    return {};
  }
  const pairs = header.split(';').flatMap((part): Array<[string, string]> => {
    const separator = part.indexOf('=');
    const name = part.slice(0, Math.max(separator, 0)).trim();
    return separator > 0 && name ? [[name, decode(part.slice(separator + 1).trim())]] : [];
  });
  return Object.fromEntries(pairs.reverse());
}

/** The visitor ID from the cookies, if it is well formed. */
export function readVisitorId(cookies: Readonly<Record<string, string>>): string | null {
  const value = cookies[VID_COOKIE];
  return value && VID_PATTERN.test(value) ? value : null;
}

interface CookieOptions {
  /** Add Secure. Left off only for plain-HTTP local development. */
  readonly secure: boolean;
}

/** First-party and readable by the browser script, which sends nothing without it. */
export function serializeVisitorCookie(vid: string, { secure }: CookieOptions): string {
  return `${VID_COOKIE}=${vid}; Path=/; Max-Age=${VID_MAX_AGE_SECONDS}; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/** Removes the visitor ID, for a visitor who has not consented. */
export function expireVisitorCookie({ secure }: CookieOptions): string {
  return `${VID_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`;
}
