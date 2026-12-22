import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { ICON_NAMES, Icon, isIconName } from '../src/icons';

const SHAPES = 'path, rect, circle';
const BOARD_ICON_COUNT = 78;

function renderSvg(element: ReactElement): SVGSVGElement {
  const { container } = render(element);
  const svg = container.querySelector('svg');
  if (svg === null) {
    throw new Error('Icon rendered no <svg>');
  }
  return svg;
}

describe('Icon', () => {
  it('ships every drawing on the Brand icons board', () => {
    expect(ICON_NAMES).toHaveLength(BOARD_ICON_COUNT);
    expect(ICON_NAMES).toEqual(
      expect.arrayContaining(['all', 'running', 'hosting', 'ab', 'more', 'inspector']),
    );
  });

  it('leaves out cloud, which the board says to draw as hosting', () => {
    expect(ICON_NAMES).not.toContain('cloud');
  });

  it.each(ICON_NAMES)('draws %s on the 16px grid with a 1.4 round stroke', (name) => {
    const svg = renderSvg(<Icon name={name} />);

    expect(svg.getAttribute('viewBox')).toBe('0 0 16 16');
    expect(svg.getAttribute('fill')).toBe('none');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.getAttribute('stroke-width')).toBe('1.4');
    expect(svg.getAttribute('stroke-linecap')).toBe('round');
    expect(svg.getAttribute('stroke-linejoin')).toBe('round');
    expect(svg.querySelectorAll(SHAPES).length).toBeGreaterThan(0);
  });

  it('is 16px by default and takes another size in px', () => {
    const regular = renderSvg(<Icon name="plus" />);
    const menu = renderSvg(<Icon name="plus" size={13} />);

    expect([regular.getAttribute('width'), regular.getAttribute('height')]).toEqual(['16', '16']);
    expect([menu.getAttribute('width'), menu.getAttribute('height')]).toEqual(['13', '13']);
  });

  it('is hidden from screen readers unless it has a label', () => {
    const svg = renderSvg(<Icon name="running" />);

    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('role')).toBeNull();
  });

  it('is an image named by its label when it has one', () => {
    render(<Icon name="warning" label="Warning" />);

    const image = screen.getByRole('img', { name: 'Warning' });
    expect(image.getAttribute('aria-hidden')).toBeNull();
  });

  it('treats an empty label as no label', () => {
    const svg = renderSvg(<Icon name="warning" label="" />);

    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('role')).toBeNull();
  });

  it('fills only the dots in more', () => {
    const more = renderSvg(<Icon name="more" />);
    const plus = renderSvg(<Icon name="plus" />);

    const dots = Array.from(more.querySelectorAll('circle'));
    expect(dots).toHaveLength(3);
    expect(dots.every((dot) => dot.getAttribute('fill') === 'currentColor')).toBe(true);
    expect(plus.querySelector('[fill]')).toBeNull();
  });

  it('adds the caller class and passes other svg props through', () => {
    const svg = renderSvg(<Icon name="search" className="toolbar-icon" data-testid="search" />);

    expect(svg.getAttribute('class')).toBe('dx-icon toolbar-icon');
    expect(svg.getAttribute('data-testid')).toBe('search');
  });
});

describe('isIconName', () => {
  it('accepts the names on the board', () => {
    expect(isIconName('plus')).toBe(true);
    expect(isIconName('checkcircle')).toBe(true);
  });

  it('rejects anything else, including object keys every object has', () => {
    expect(isIconName('cloud')).toBe(false);
    expect(isIconName('toString')).toBe(false);
    expect(isIconName('__proto__')).toBe(false);
    expect(isIconName(42)).toBe(false);
    expect(isIconName(undefined)).toBe(false);
  });
});
