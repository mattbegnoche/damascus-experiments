import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button, EmptyState } from '../src';

describe('EmptyState', () => {
  it('is a section named by its heading, with a description and actions', () => {
    render(
      <EmptyState
        icon="goals"
        title="Add a goal first"
        description="Tests need something to count: a form submit, a click or a thank-you page."
        actions={<Button icon="plus">Add Conversion</Button>}
      />,
    );

    const section = screen.getByRole('region', { name: 'Add a goal first' });
    expect(section.tagName).toBe('SECTION');
    expect(screen.getByRole('heading', { level: 2, name: 'Add a goal first' })).toBeTruthy();
    expect(section.textContent).toContain('Tests need something to count');
    expect(screen.getByRole('button', { name: 'Add Conversion' })).toBeTruthy();
  });

  it('takes another heading level', () => {
    render(<EmptyState icon="sparkle" title="Ask your agent" headingLevel={3} />);

    expect(screen.getByRole('heading', { level: 3, name: 'Ask your agent' })).toBeTruthy();
  });

  it('is stacked by default, with a 22px icon on a red tile', () => {
    const { container } = render(<EmptyState icon="sparkle" title="Ask your agent" />);

    const section = screen.getByRole('region');
    const icon = container.querySelector('.dx-empty__tile svg');
    expect(section.dataset.layout).toBe('stacked');
    expect(icon?.getAttribute('width')).toBe('22');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
  });

  it('can sit inline as a callout row, with an 18px icon', () => {
    const { container } = render(
      <EmptyState icon="goals" title="Add a goal first" layout="inline" />,
    );

    expect(screen.getByRole('region').dataset.layout).toBe('inline');
    expect(container.querySelector('.dx-empty__tile svg')?.getAttribute('width')).toBe('18');
  });

  it('leaves out the description and actions when there are none', () => {
    const { container } = render(<EmptyState icon="all" title="No experiments yet" />);

    expect(container.querySelector('.dx-empty__description')).toBeNull();
    expect(container.querySelector('.dx-empty__actions')).toBeNull();
  });

  it('is a card, and takes a class and section props', () => {
    render(
      <EmptyState icon="all" title="No experiments yet" className="first-run" id="first-run" />,
    );

    const section = screen.getByRole('region', { name: 'No experiments yet' });
    expect(section.className).toBe('dx-card dx-empty first-run');
    expect(section.id).toBe('first-run');
  });
});
