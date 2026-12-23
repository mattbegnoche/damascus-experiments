import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../src';

describe('Button', () => {
  it('is a neutral button that never submits a form by accident', () => {
    render(<Button>Pause</Button>);

    const button = screen.getByRole('button', { name: 'Pause' });
    expect(button.getAttribute('type')).toBe('button');
    expect(button.dataset.variant).toBe('neutral');
    expect(button.className).toBe('dx-button');
  });

  it.each(['primary', 'plain', 'destructive'] as const)('draws the %s variant', (variant) => {
    render(<Button variant={variant}>Launch</Button>);

    expect(screen.getByRole('button', { name: 'Launch' }).dataset.variant).toBe(variant);
  });

  it('submits when asked to', () => {
    render(<Button type="submit">Save</Button>);

    expect(screen.getByRole('button', { name: 'Save' }).getAttribute('type')).toBe('submit');
  });

  it('runs its action on click, Enter and Space', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Launch</Button>);

    await user.click(screen.getByRole('button', { name: 'Launch' }));
    await user.keyboard('{Enter}');
    await user.keyboard(' ');

    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('does nothing while disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Launch
      </Button>,
    );

    await user.click(screen.getByRole('button', { name: 'Launch' }));

    expect(onClick).not.toHaveBeenCalled();
  });

  it('draws a 15px icon before the label and a 13px icon after it, both decorative', () => {
    render(
      <Button icon="plus" trailingIcon="down">
        New Experiment
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'New Experiment' });
    const [leading, trailing] = Array.from(button.querySelectorAll('svg'));
    expect(leading?.getAttribute('width')).toBe('15');
    expect(trailing?.getAttribute('width')).toBe('13');
    expect(leading?.getAttribute('aria-hidden')).toBe('true');
    expect(trailing?.getAttribute('aria-hidden')).toBe('true');
    expect(button.firstElementChild).toBe(leading);
    expect(button.lastElementChild).toBe(trailing);
  });

  it('is square and named by aria-label when it only has an icon', () => {
    render(<Button icon="trash" variant="plain" aria-label="Remove URL rule" />);

    const button = screen.getByRole('button', { name: 'Remove URL rule' });
    expect(button.dataset.iconOnly).toBe('true');
  });

  it('is not marked icon-only when it has a label', () => {
    render(<Button icon="copy">Copy</Button>);

    expect(screen.getByRole('button', { name: 'Copy' }).dataset.iconOnly).toBeUndefined();
  });

  it('adds the caller class and hands its ref to the button element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <Button ref={ref} className="toolbar-action">
        Share
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Share' });
    expect(ref.current).toBe(button);
    expect(button.className).toBe('dx-button toolbar-action');
  });

  it('asks for an aria-label when there is no text', () => {
    // @ts-expect-error: an icon-only button must have an aria-label.
    const unnamed = <Button icon="plus" />;

    expect(unnamed.props).toEqual({ icon: 'plus' });
  });
});
