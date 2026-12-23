const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
/** Bytes at or above this are skipped, so every character is equally likely. */
const UNBIASED_LIMIT = 248;
/** getRandomValues fills at most 64 KiB per call. */
const MAX_RANDOM_BYTES = 65_536;
const ID_LENGTH = 20;
const VISITOR_ID_LENGTH = 22;

export const ID_PREFIXES = {
  workspace: 'ws',
  site: 'site',
  experiment: 'exp',
  goal: 'goal',
} as const;

export type IdKind = keyof typeof ID_PREFIXES;

/** A random string of base62 characters from the platform's secure random source. */
export function randomBase62(length: number): string {
  const characters: string[] = [];
  while (characters.length < length) {
    for (const byte of crypto.getRandomValues(
      new Uint8Array(Math.min(length * 2, MAX_RANDOM_BYTES)),
    )) {
      if (byte < UNBIASED_LIMIT && characters.length < length) {
        characters.push(BASE62.charAt(byte % BASE62.length));
      }
    }
  }
  return characters.join('');
}

/** A new prefixed ID, such as `site_4kT0…`. A site's ID is also its public site key. */
export function newId(kind: IdKind): string {
  return `${ID_PREFIXES[kind]}_${randomBase62(ID_LENGTH)}`;
}

/** A new random visitor ID for the `dx_vid` cookie. */
export function newVisitorId(): string {
  return randomBase62(VISITOR_ID_LENGTH);
}
