import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SplitBar, type SplitSegment } from '../src';

const EVEN: readonly SplitSegment[] = [
  { key: 'a', label: 'Control', share: 50 },
  { key: 'b', label: 'Variant B', share: 50 },
];

function legend(container: HTMLElement): string[] {
  return Array.from(
    container.querySelectorAll('.dx-split__legend > *'),
    (item) => item.textContent ?? '',
  );
}

function bars(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('.dx-split__segment'));
}

describe('SplitBar', () => {
  it('labels each variant with its share under a decorative bar', () => {
    const { container } = render(<SplitBar segments={EVEN} />);

    expect(legend(container)).toEqual(['Control 50%', 'Variant B 50%']);
    expect(container.querySelector('.dx-split__bar')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('sizes segments by share and colors them in series order', () => {
    const { container } = render(
      <SplitBar
        segments={[
          { key: 'a', label: 'Control', share: 34 },
          { key: 'b', label: 'Variant B', share: 33 },
          { key: 'c', label: 'Variant C', share: 33 },
        ]}
      />,
    );

    const segments = bars(container);
    expect(segments.map((segment) => segment.style.flexGrow)).toEqual(['34', '33', '33']);
    expect(segments.map((segment) => segment.style.backgroundColor)).toEqual([
      'var(--dx-color-series-a)',
      'var(--dx-color-series-b)',
      'var(--dx-color-series-c)',
    ]);
  });

  it('takes a color of its own for a segment', () => {
    const { container } = render(
      <SplitBar
        segments={[
          { key: 'a', label: 'Control', share: 50 },
          { key: 'd', label: 'Variant D', share: 50, color: 'rgb(63, 111, 232)' },
        ]}
      />,
    );

    expect(bars(container)[1]?.style.backgroundColor).toBe('rgb(63, 111, 232)');
  });

  it('turns weights into percents', () => {
    const { container } = render(
      <SplitBar
        segments={[
          { key: 'a', label: 'Control', share: 1 },
          { key: 'b', label: 'Variant B', share: 3 },
        ]}
      />,
    );

    expect(legend(container)).toEqual(['Control 25%', 'Variant B 75%']);
  });

  it('lists a variant with no traffic but draws no segment for it', () => {
    const { container } = render(
      <SplitBar
        segments={[
          { key: 'a', label: 'Control', share: 50 },
          { key: 'b', label: 'Variant B', share: 50 },
          { key: 'c', label: 'Variant C', share: 0 },
        ]}
      />,
    );

    expect(legend(container)).toEqual(['Control 50%', 'Variant B 50%', 'Variant C 0%']);
    expect(bars(container)).toHaveLength(2);
  });

  it('drops shares that are negative or not numbers, and keeps colors by position', () => {
    const { container } = render(
      <SplitBar
        segments={[
          { key: 'a', label: 'Control', share: Number.NaN },
          { key: 'b', label: 'Variant B', share: -10 },
          { key: 'c', label: 'Variant C', share: 100 },
        ]}
      />,
    );

    expect(legend(container)).toEqual(['Variant C 100%']);
    expect(bars(container)[0]?.style.backgroundColor).toBe('var(--dx-color-series-c)');
  });

  it('shows nothing to split when every share is zero', () => {
    const { container } = render(
      <SplitBar segments={[{ key: 'a', label: 'Control', share: 0 }]} />,
    );

    expect(legend(container)).toEqual(['Control 0%']);
    expect(bars(container)).toHaveLength(0);
  });

  it('becomes a named image when the legend is hidden', () => {
    render(<SplitBar segments={EVEN} hasLegend={false} />);

    expect(
      screen.getByRole('img', { name: 'Traffic split: Control 50%, Variant B 50%' }),
    ).toBeTruthy();
  });

  it('takes its own name, class and props', () => {
    const { container } = render(
      <SplitBar
        segments={EVEN}
        hasLegend={false}
        aria-label="Visitors"
        className="sheet-split"
        title="Even split"
      />,
    );

    expect(screen.getByRole('img', { name: 'Visitors: Control 50%, Variant B 50%' })).toBeTruthy();
    expect(container.firstElementChild?.className).toBe('dx-split sheet-split');
    expect(container.firstElementChild?.getAttribute('title')).toBe('Even split');
  });
});
