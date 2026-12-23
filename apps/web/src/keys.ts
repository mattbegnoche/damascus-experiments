/** The longest key the Worker takes for a goal or a test. */
const KEY_MAX_LENGTH = 63;

/** A key for a new goal or test: its name in lowercase letters and digits, joined by dashes. */
export function keyFromName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, KEY_MAX_LENGTH)
    .replace(/-+$/, '');
}
