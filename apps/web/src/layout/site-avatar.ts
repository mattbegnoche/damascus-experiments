/** The canvas's client avatars: blue, orange, green and purple. White initials read on each, in both themes. */
export const SITE_AVATAR_COLORS = ['#3f6fe8', '#d9650b', '#1e8a4c', '#7a5af8'] as const;
export type SiteAvatarColor = (typeof SITE_AVATAR_COLORS)[number];

const NO_INITIALS = '?';
const LETTER = /[\p{L}\p{N}]/gu;
const HASH_MULTIPLIER = 31;

function lettersOf(word: string): string[] {
  return word.match(LETTER) ?? [];
}

/** "Acme Co" → "AC", "Harbor & Pine" → "HP", "Portfolio" → "PO". */
export function initials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .map(lettersOf)
    .filter((letters) => letters.length > 0);
  const [first, second] = words;
  if (first === undefined) {
    return NO_INITIALS;
  }
  const letters = second === undefined ? first.slice(0, 2) : [first[0], second[0]];
  return letters.join('').toUpperCase();
}

/** The same color for a site on every visit, so people learn which one is which. */
export function avatarColor(siteId: string): SiteAvatarColor {
  let hash = 0;
  for (const character of siteId) {
    hash = (hash * HASH_MULTIPLIER + (character.codePointAt(0) ?? 0)) >>> 0;
  }
  return SITE_AVATAR_COLORS[hash % SITE_AVATAR_COLORS.length] ?? SITE_AVATAR_COLORS[0];
}
