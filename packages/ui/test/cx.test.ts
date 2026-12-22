import { describe, expect, it } from 'vitest';
import { cx } from '../src/internal/cx';

describe('cx', () => {
  it('joins class names with single spaces', () => {
    expect(cx('dx-button', 'extra')).toBe('dx-button extra');
  });

  it('skips false, null, undefined and empty strings', () => {
    expect(cx('dx-card', false, null, undefined, '', 'wide')).toBe('dx-card wide');
  });

  it('returns an empty string when nothing is left', () => {
    expect(cx(undefined, false)).toBe('');
  });
});
