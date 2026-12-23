import { describe, expect, it } from 'vitest';
import { SERIES_FALLBACK_COLOR, seriesColor } from '../src';
import {
  declaredProperties,
  referencedProperties,
  STYLESHEETS,
  stylesheet,
  tokensCss,
  tokenValue,
} from './css';

describe('design tokens', () => {
  it.each([
    // The role table on the Brand page: name, light, dark.
    ['--dx-color-accent-text', '#c42f36', '#ff7a7f'],
    ['--dx-color-accent', '#d23a40', '#e5484d'],
    ['--dx-color-series-a', '#6b7380', '#a9b0bb'],
    ['--dx-color-series-b', '#e0434a', '#ff5c62'],
    ['--dx-color-positive-text', '#1d7a38', '#5bd978'],
    ['--dx-color-text', '#1d1d1f', '#f5f5f7'],
    ['--dx-color-text-secondary', '#6a6a70', '#a1a1a7'],
    ['--dx-color-window', '#f4f5f7', '#1c1d20'],
  ])('%s is %s in light mode and %s in dark mode', (name, light, dark) => {
    expect(tokenValue(name)).toBe(`light-dark(${light}, ${dark})`);
  });

  it.each([
    ['--dx-brand-forge', '#d43b41'],
    ['--dx-brand-ember', '#ff6a6f'],
    ['--dx-brand-graphite', '#1a1b20'],
    ['--dx-brand-steel', '#9ca2ab'],
    ['--dx-brand-polished', '#e6e8ec'],
  ])('keeps the brand palette color %s at %s', (name, value) => {
    expect(tokenValue(name)).toBe(value);
  });

  it.each([
    ['--dx-radius-window', '28px'],
    ['--dx-radius-card', '22px'],
    ['--dx-radius-panel', '20px'],
    ['--dx-radius-tile', '16px'],
    ['--dx-radius-control', '10px'],
    ['--dx-radius-avatar', '9px'],
    ['--dx-radius-chip', '7px'],
    ['--dx-radius-pill', '999px'],
  ])('follows the squircle radius scale: %s is %s', (name, value) => {
    expect(tokenValue(name)).toBe(value);
  });

  it('follows the system appearance unless data-theme picks one', () => {
    const css = tokensCss();
    expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*light dark;/);
    expect(css).toMatch(/\[data-theme=["']light["']\]\s*\{\s*color-scheme:\s*light;/);
    expect(css).toMatch(/\[data-theme=["']dark["']\]\s*\{\s*color-scheme:\s*dark;/);
  });

  it('declares every custom property a stylesheet uses', () => {
    const declared = new Set(
      Object.values(STYLESHEETS).flatMap((css) => [...declaredProperties(css)]),
    );
    const missing = Object.entries(STYLESHEETS).flatMap(([path, css]) =>
      [...referencedProperties(css)]
        .filter((name) => !declared.has(name))
        .map((name) => `${path}: ${name}`),
    );
    expect(missing).toEqual([]);
  });

  it('pulls every stylesheet into styles.css', () => {
    const entry = stylesheet('../src/styles.css');
    const imported = new Set(
      Array.from(
        entry.matchAll(/@import\s+["']\.\/([^"']+)["']/g),
        (match) => `../src/${match[1] ?? ''}`,
      ),
    );
    const others = Object.keys(STYLESHEETS).filter((path) => path !== '../src/styles.css');
    expect(others.filter((path) => !imported.has(path))).toEqual([]);
  });
});

describe('seriesColor', () => {
  it('colors control, variant B and variant C from the series tokens', () => {
    expect([0, 1, 2].map(seriesColor)).toEqual([
      'var(--dx-color-series-a)',
      'var(--dx-color-series-b)',
      'var(--dx-color-series-c)',
    ]);
  });

  it('falls back to a neutral steel for variants the design has no color for', () => {
    expect(seriesColor(3)).toBe(SERIES_FALLBACK_COLOR);
    expect(seriesColor(7)).toBe(SERIES_FALLBACK_COLOR);
  });

  it('falls back for positions that are not whole, non-negative numbers', () => {
    expect(seriesColor(-1)).toBe(SERIES_FALLBACK_COLOR);
    expect(seriesColor(1.5)).toBe(SERIES_FALLBACK_COLOR);
    expect(seriesColor(Number.NaN)).toBe(SERIES_FALLBACK_COLOR);
  });

  it('declares the fallback color in tokens.css', () => {
    expect(SERIES_FALLBACK_COLOR).toBe('var(--dx-color-series-other)');
    expect(declaredProperties(tokensCss()).has('--dx-color-series-other')).toBe(true);
  });
});
