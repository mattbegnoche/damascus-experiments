import { describe, expect, it } from 'vitest';
import { murmur3 } from '../src/hash';

// Reference values computed with murmurhash3js-revisited 3.0.0 (x86, 32-bit).
// They also match the published SMHasher vectors for the shared inputs.
const VECTORS: Array<[string, number, number]> = [
  ['', 0, 0],
  ['', 1, 1364076727],
  ['', 0xffffffff, 2180083513],
  ['a', 0, 1009084850],
  ['ab', 0, 2613040991],
  ['abc', 0, 3017643002],
  ['abcd', 0, 1139631978],
  ['Hello, world!', 0, 3224780355],
  ['Hello, world!', 0x9747b28c, 612912314],
  ['The quick brown fox jumps over the lazy dog', 0, 776992547],
  ['The quick brown fox jumps over the lazy dog', 0x9747b28c, 799549133],
  ['v_7f3ac21:homepage-hero', 0, 2615118105],
  ['homepage-hero:v_7f3ac21', 0, 3392198561],
];

describe('murmur3', () => {
  it.each(VECTORS)('hashes %j with seed %i to the reference value', (input, seed, expected) => {
    expect(murmur3(input, seed)).toBe(expected);
  });

  it('uses seed 0 by default', () => {
    expect(murmur3('abc')).toBe(3017643002);
  });

  it('always returns an unsigned 32-bit integer', () => {
    for (const input of ['x', 'longer input that spans blocks', 'v:1', '0123456789abcdef']) {
      const hash = murmur3(input);
      expect(Number.isInteger(hash)).toBe(true);
      expect(hash).toBeGreaterThanOrEqual(0);
      expect(hash).toBeLessThan(2 ** 32);
    }
  });
});
