const C1 = 0xcc9e2d51;
const C2 = 0x1b873593;

/**
 * MurmurHash3, x86 32-bit variant, returned as an unsigned integer.
 *
 * Reads one byte per character, so it matches the reference implementation for
 * ASCII input. Every hashed value (experiment keys and visitor IDs) is validated
 * as ASCII, which keeps assignment identical at the edge, on a server and in a browser.
 */
export function murmur3(input: string, seed = 0): number {
  const length = input.length;
  const blockEnd = length - (length % 4);
  let hash = seed >>> 0;

  for (let index = 0; index < blockEnd; index += 4) {
    let block =
      (input.charCodeAt(index) & 0xff) |
      ((input.charCodeAt(index + 1) & 0xff) << 8) |
      ((input.charCodeAt(index + 2) & 0xff) << 16) |
      ((input.charCodeAt(index + 3) & 0xff) << 24);
    block = Math.imul(block, C1);
    block = (block << 15) | (block >>> 17);
    block = Math.imul(block, C2);
    hash ^= block;
    hash = (hash << 13) | (hash >>> 19);
    hash = (Math.imul(hash, 5) + 0xe6546b64) | 0;
  }

  const remainder = length - blockEnd;
  if (remainder > 0) {
    let tail = 0;
    for (let offset = remainder - 1; offset >= 0; offset -= 1) {
      tail ^= (input.charCodeAt(blockEnd + offset) & 0xff) << (offset * 8);
    }
    tail = Math.imul(tail, C1);
    tail = (tail << 15) | (tail >>> 17);
    tail = Math.imul(tail, C2);
    hash ^= tail;
  }

  hash ^= length;
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}
