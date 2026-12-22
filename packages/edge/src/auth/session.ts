import type { Context } from 'hono';
import { deleteCookie, generateSignedCookie, getSignedCookie } from 'hono/cookie';
import type { CookieOptions } from 'hono/utils/cookie';

/** How long a browser stays signed in. Rotating API_TOKEN signs every browser out at once. */
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const MS_PER_SECOND = 1000;
const COOKIE_NAME = 'dx_session';
/** The signed value: a format version, then the expiry in Unix seconds. */
const VALUE_PATTERN = /^v1-(\d{1,12})$/;
/** Sessions are signed with a key derived from API_TOKEN, never with the token itself. */
const KEY_LABEL = 'damascus browser session v1';
const encoder = new TextEncoder();

export interface Session {
  readonly expiresAt: string;
}

export interface CreatedSession {
  readonly session: Session;
  /** The Set-Cookie header value. */
  readonly cookie: string;
}

export interface SessionOptions {
  /** When the session starts, in milliseconds. */
  readonly now: number;
  readonly isSecure: boolean;
}

async function signingKey(apiToken: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(apiToken),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return crypto.subtle.sign('HMAC', key, encoder.encode(KEY_LABEL));
}

/**
 * Over https the cookie is `__Host-dx_session`: Secure, and only ever set by
 * this exact host, so no other subdomain can plant one. Plain http, used in
 * local development, can carry neither.
 */
function cookieOptions(isSecure: boolean): CookieOptions {
  return isSecure
    ? { httpOnly: true, sameSite: 'Strict', path: '/', secure: true, prefix: 'host' }
    : { httpOnly: true, sameSite: 'Strict', path: '/' };
}

export function isSecureRequest(c: Context): boolean {
  return new URL(c.req.url).protocol === 'https:';
}

/** A new session and the cookie that carries it. The value is signed, never secret. */
export async function createSession(
  apiToken: string,
  { now, isSecure }: SessionOptions,
): Promise<CreatedSession> {
  const expiresAtSeconds = Math.floor(now / MS_PER_SECOND) + SESSION_TTL_SECONDS;
  const cookie = await generateSignedCookie(
    COOKIE_NAME,
    `v1-${expiresAtSeconds}`,
    await signingKey(apiToken),
    { ...cookieOptions(isSecure), maxAge: SESSION_TTL_SECONDS },
  );
  return {
    cookie,
    session: { expiresAt: new Date(expiresAtSeconds * MS_PER_SECOND).toISOString() },
  };
}

/** The request's session, or null when it has none, or one that is forged, altered or expired. */
export async function readSession(
  c: Context,
  apiToken: string,
  now: number,
): Promise<Session | null> {
  const value = await getSignedCookie(
    c,
    await signingKey(apiToken),
    COOKIE_NAME,
    isSecureRequest(c) ? 'host' : undefined,
  );
  const match = typeof value === 'string' ? VALUE_PATTERN.exec(value) : null;
  const expiresAt = match ? Number(match[1]) * MS_PER_SECOND : 0;
  return expiresAt > now ? { expiresAt: new Date(expiresAt).toISOString() } : null;
}

/** Tells the browser to drop its session cookie. */
export function clearSession(c: Context): void {
  deleteCookie(c, COOKIE_NAME, cookieOptions(isSecureRequest(c)));
}
