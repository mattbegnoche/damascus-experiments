import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Card, StatCard } from '../src';

describe('Card', () => {
  it('is a padded div by default', () => {
    render(<Card>Install snippet</Card>);

    const card = screen.getByText('Install snippet');
    expect(card.tagName).toBe('DIV');
    expect(card.className).toBe('dx-card');
    expect(card.dataset.padding).toBe('regular');
  });

  it('can be a named section', () => {
    render(
      <Card as="section" aria-labelledby="recent-heading">
        <h2 id="recent-heading">Recent Experiments</h2>
      </Card>,
    );

    const section = screen.getByRole('region', { name: 'Recent Experiments' });
    expect(section.tagName).toBe('SECTION');
  });

  it('can be an article', () => {
    render(<Card as="article">Finding</Card>);

    expect(screen.getByRole('article').textContent).toBe('Finding');
  });

  it('drops its padding to hold a table edge to edge', () => {
    render(
      <Card padding="none" className="experiments-card">
        Table
      </Card>,
    );

    const card = screen.getByText('Table');
    expect(card.dataset.padding).toBe('none');
    expect(card.className).toBe('dx-card experiments-card');
  });
});

describe('StatCard', () => {
  it('pairs the label with its value and caption as a description list', () => {
    const { container } = render(
      <StatCard label="Visitors Bucketed" value="64,226" caption="same visitor, same variant" />,
    );

    const term = container.querySelector('dt');
    const descriptions = Array.from(container.querySelectorAll('dd'), (node) => node.textContent);
    expect(term?.textContent).toBe('Visitors Bucketed');
    expect(descriptions).toEqual(['64,226', 'same visitor, same variant']);
    expect(container.querySelector('.dx-card .dx-stat__value')?.textContent).toBe('64,226');
  });

  it('leaves the caption out when there is none', () => {
    const { container } = render(<StatCard label="Running" value={4} />);

    expect(Array.from(container.querySelectorAll('dd'), (node) => node.textContent)).toEqual(['4']);
  });

  it('passes card props through', () => {
    const { container } = render(<StatCard label="Running" value={4} className="summary-stat" />);

    expect(container.firstElementChild?.className).toBe('dx-card dx-stat-card summary-stat');
  });
});
