import { describe, expect, it } from 'vitest';
import { keyFromName } from '../src/keys';

describe('keyFromName', () => {
  it('turns a name into a key', () => {
    expect(keyFromName('View All Click')).toBe('view-all-click');
    expect(keyFromName('  Café signup!  ')).toBe('cafe-signup');
    expect(keyFromName('Read 75% of a blog post')).toBe('read-75-of-a-blog-post');
  });

  it('is empty when the name has no letters or digits', () => {
    expect(keyFromName('')).toBe('');
    expect(keyFromName(' — ')).toBe('');
  });

  it('stops at 63 characters without a dash at the end', () => {
    const key = keyFromName(`${'a'.repeat(62)} b`);
    expect(key).toBe('a'.repeat(62));
  });
});
