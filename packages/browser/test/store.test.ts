import { describe, expect, it, vi } from 'vitest';
import { readCookie, writeCookie } from '../src/cookies';
import { isDebugging, report } from '../src/debug';
import { forgetSeen, loadSeen, saveSeen, withConversion, withExposure } from '../src/store';
import { deleteCookie, setCookie, VID } from './helpers';

describe('seen store', () => {
  it('round-trips, and starts fresh for another visitor', () => {
    const seen = withConversion(withExposure(loadSeen(VID), 'hero:1'), 'cta');
    saveSeen(seen);
    expect(loadSeen(VID)).toEqual({ v: VID, x: ['hero:1'], c: ['cta'] });
    expect(loadSeen('AnotherVisitor00000000')).toEqual({
      v: 'AnotherVisitor00000000',
      x: [],
      c: [],
    });
  });

  it('clears once-only goals on a new exposure, and keeps the latest 100 exposures', () => {
    const full = {
      v: VID,
      x: Array.from({ length: 100 }, (_, index) => `test-${index}:1`),
      c: ['cta'],
    };
    const next = withExposure(full, 'newest:1');
    expect(next.x).toHaveLength(100);
    expect(next.x[0]).toBe('test-1:1');
    expect(next.x.at(-1)).toBe('newest:1');
    expect(next.c).toEqual([]);
  });

  it('copes with corrupt or blocked storage', () => {
    localStorage.setItem('dx', '{not json');
    expect(loadSeen(VID)).toEqual({ v: VID, x: [], c: [] });
    const blocked = (): never => {
      throw new DOMException('blocked', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
    expect(() => saveSeen(loadSeen(VID))).not.toThrow();
    expect(() => forgetSeen()).not.toThrow();
  });
});

describe('cookies', () => {
  it('reads a cookie by its exact name', () => {
    setCookie('xdx_vid', 'wrong');
    setCookie('dx_vid', 'right');
    expect(readCookie('dx_vid')).toBe('right');
    expect(readCookie('dx_missing')).toBeUndefined();
    deleteCookie('xdx_vid');
  });

  it('writes site-wide cookies, Secure on HTTPS, and deletes them', () => {
    const written: string[] = [];
    const descriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
    vi.spyOn(document, 'cookie', 'set').mockImplementation((value: string) => {
      written.push(value);
      descriptor?.set?.call(document, value);
    });
    writeCookie('dx_consent', '1', 60);
    writeCookie('dx_consent', '', 0);
    expect(written).toEqual([
      'dx_consent=1; Path=/; Max-Age=60; SameSite=Lax; Secure',
      'dx_consent=; Path=/; Max-Age=0; SameSite=Lax; Secure',
    ]);
  });
});

describe('debug report', () => {
  it('prints only with ?dx_debug=1', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    report('quiet');
    expect(isDebugging()).toBe(false);
    expect(info).not.toHaveBeenCalled();
    history.replaceState(null, '', '/?utm_source=x&dx_debug=1');
    report('loud', { a: 1 });
    report('bare');
    expect(info.mock.calls).toEqual([
      ['[damascus] loud', { a: 1 }],
      ['[damascus] bare', ''],
    ]);
    history.replaceState(null, '', '/?dx_debug=10');
    expect(isDebugging()).toBe(false);
  });
});
