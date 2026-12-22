/** Every stylesheet in src, keyed by its path relative to this folder, read as text. */
export const STYLESHEETS: Readonly<Record<string, string>> = import.meta.glob('../src/**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const TOKENS_PATH = '../src/tokens/tokens.css';

export function stylesheet(path: string): string {
  const text = STYLESHEETS[path];
  if (text === undefined) {
    throw new Error(`No stylesheet at ${path}`);
  }
  return text;
}

export function tokensCss(): string {
  return stylesheet(TOKENS_PATH);
}

function collapse(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

/** The value a custom property is first declared with in tokens.css, whitespace collapsed. */
export function tokenValue(name: string): string {
  const match = new RegExp(`${name}:\\s*([^;]+);`).exec(tokensCss());
  if (!match?.[1]) {
    throw new Error(`tokens.css doesn't declare ${name}`);
  }
  return collapse(match[1]);
}

export function declaredProperties(css: string): ReadonlySet<string> {
  return new Set(Array.from(css.matchAll(/(--dx-[a-z0-9-]+)\s*:/g), (match) => match[1] ?? ''));
}

export function referencedProperties(css: string): ReadonlySet<string> {
  return new Set(Array.from(css.matchAll(/var\(\s*(--dx-[a-z0-9-]+)/g), (match) => match[1] ?? ''));
}
