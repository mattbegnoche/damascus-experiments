import { describe, expect, it } from 'vitest';
import { safeRedirect } from '../src/paths';

describe('safeRedirect', () => {
  it('keeps a path inside the app, with its query', () => {
    expect(safeRedirect('/sites/site_1?status=running')).toBe('/sites/site_1?status=running');
    expect(safeRedirect('/')).toBe('/');
  });

  it('gives back the path as resolved, without dot segments', () => {
    expect(safeRedirect('/sites/../sites/site_1?status=running')).toBe(
      '/sites/site_1?status=running',
    );
  });

  it('drops anything that could leave the app or loop back to sign-in', () => {
    for (const value of [
      'https://evil.example/',
      '//evil.example',
      '/\\evil.example',
      '/\t/evil.example',
      // Dot segments collapse this to "//evil.example", which reads as another host.
      '/x/../..//evil.example',
      'javascript:alert(1)',
      'sites/site_1',
      '',
      '/sign-in',
      '/sign-in?redirect=/',
      undefined,
      42,
    ]) {
      expect(safeRedirect(value)).toBeUndefined();
    }
  });
});
