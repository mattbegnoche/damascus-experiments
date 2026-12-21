import { describe, expect, it } from 'vitest';
import {
  expireVisitorCookie,
  parseCookies,
  readVisitorId,
  serializeVisitorCookie,
  VID_MAX_AGE_SECONDS,
} from '../../src/server/cookies';

describe('parseCookies', () => {
  it('reads name and value pairs', () => {
    expect(parseCookies('a=1; dx_vid=abc;  b = two words ')).toEqual({
      a: '1',
      dx_vid: 'abc',
      b: 'two words',
    });
  });

  it('keeps = inside values and decodes them', () => {
    expect(parseCookies('token=a=b=c; name=J%C3%BCrgen')).toEqual({
      token: 'a=b=c',
      name: 'Jürgen',
    });
  });

  it('keeps the first of two cookies with the same name and skips malformed parts', () => {
    expect(parseCookies('x=1; x=2; novalue; =empty; bad=%E0%A4%A')).toEqual({
      x: '1',
      bad: '%E0%A4%A',
    });
  });

  it('handles a missing header', () => {
    expect(parseCookies(null)).toEqual({});
  });
});

describe('readVisitorId', () => {
  it('accepts a well-formed ID and rejects anything else', () => {
    expect(readVisitorId({ dx_vid: 'Vb3kq9ZrT2xLmN8pQwE4sA' })).toBe('Vb3kq9ZrT2xLmN8pQwE4sA');
    expect(readVisitorId({ dx_vid: 'short' })).toBeNull();
    expect(readVisitorId({ dx_vid: '<script>alert(1)</script>xxxxxxxx' })).toBeNull();
    expect(readVisitorId({})).toBeNull();
  });
});

describe('serializeVisitorCookie', () => {
  it('sets a one-year, first-party cookie the browser script can read', () => {
    const cookie = serializeVisitorCookie('Vb3kq9ZrT2xLmN8pQwE4sA', { secure: true });
    expect(cookie).toBe(
      `dx_vid=Vb3kq9ZrT2xLmN8pQwE4sA; Path=/; Max-Age=${VID_MAX_AGE_SECONDS}; SameSite=Lax; Secure`,
    );
    expect(cookie).not.toMatch(/HttpOnly/i);
  });

  it('leaves out Secure on plain-HTTP local development', () => {
    expect(serializeVisitorCookie('Vb3kq9ZrT2xLmN8pQwE4sA', { secure: false })).not.toMatch(
      /Secure/,
    );
  });
});

describe('expireVisitorCookie', () => {
  it('tells the browser to drop the visitor ID', () => {
    expect(expireVisitorCookie({ secure: false })).toBe('dx_vid=; Path=/; Max-Age=0; SameSite=Lax');
  });
});
