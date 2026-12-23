import { describe, expect, it } from 'vitest';
import { avatarColor, initials, SITE_AVATAR_COLORS } from '../src/layout/site-avatar';

describe('initials', () => {
  it('takes the first letters of the first two words', () => {
    expect(initials('Acme Co')).toBe('AC');
    expect(initials('Harbor & Pine')).toBe('HP');
  });

  it('takes the first two letters of a single word', () => {
    expect(initials('Portfolio')).toBe('PO');
    expect(initials('mattbegnoche.com')).toBe('MA');
  });

  it('keeps one letter for a one-letter name and a mark for an empty one', () => {
    expect(initials('x')).toBe('X');
    expect(initials('   ')).toBe('?');
  });
});

describe('avatarColor', () => {
  it('gives each site the same color every time, from the palette', () => {
    expect(avatarColor('site_portfolio')).toBe(avatarColor('site_portfolio'));
    expect(SITE_AVATAR_COLORS).toContain(avatarColor('site_portfolio'));
  });

  it('spreads sites across the palette', () => {
    const colors = new Set(
      ['site_a', 'site_b', 'site_c', 'site_d', 'site_e', 'site_f', 'site_g'].map(avatarColor),
    );
    expect(colors.size).toBeGreaterThan(1);
  });
});
