import { describe, expect, it } from 'vitest';
import { labelVariants, titlesByKey } from '../src/results/variant-labels';

describe('labelVariants', () => {
  it('calls the first variant control and lettered ones by letter, keeping their names', () => {
    expect(
      labelVariants([
        { key: 'a', name: 'Built to last', weight: 50 },
        { key: 'b', name: 'Delivered in two weeks', weight: 50 },
      ]),
    ).toEqual([
      { key: 'a', title: 'Control', detail: 'Built to last' },
      { key: 'b', title: 'Variant B', detail: 'Delivered in two weeks' },
    ]);
  });

  it('says a name once when it is already the title', () => {
    expect(
      labelVariants([
        { key: 'a', name: 'Control', weight: 50 },
        { key: 'b', name: 'variant b', weight: 50 },
      ]),
    ).toEqual([
      { key: 'a', title: 'Control', detail: undefined },
      { key: 'b', title: 'Variant B', detail: undefined },
    ]);
  });

  it('uses the name for a variant whose key is a word', () => {
    expect(
      labelVariants([
        { key: 'a', name: 'Original', weight: 50 },
        { key: 'long-copy', name: 'Long copy', weight: 50 },
      ])[1],
    ).toEqual({ key: 'long-copy', title: 'Long copy', detail: undefined });
  });

  it('maps keys to titles', () => {
    const labels = labelVariants([
      { key: 'a', name: 'Original', weight: 50 },
      { key: 'b', name: 'New', weight: 50 },
    ]);
    expect(titlesByKey(labels)).toEqual(
      new Map([
        ['a', 'Control'],
        ['b', 'Variant B'],
      ]),
    );
  });
});
