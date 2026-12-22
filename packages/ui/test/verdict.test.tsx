import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button, VerdictBanner } from '../src';

describe('VerdictBanner', () => {
  it('is a section named by its heading, neutral by default', () => {
    render(
      <VerdictBanner
        title="No winner yet"
        message="Neither version has pulled ahead. Most tests need one to three weeks."
      />,
    );

    const section = screen.getByRole('region', { name: 'No winner yet' });
    expect(screen.getByRole('heading', { level: 2, name: 'No winner yet' })).toBeTruthy();
    expect(section.textContent).toContain('Neither version has pulled ahead.');
    expect(section.dataset.tone).toBe('neutral');
  });

  it.each(['winner', 'warning'] as const)('takes the %s tone', (tone) => {
    render(<VerdictBanner title="Variant B is very likely better" tone={tone} />);

    expect(screen.getByRole('region').dataset.tone).toBe(tone);
  });

  it('pairs each stat label with its value, with wins in green', () => {
    const { container } = render(
      <VerdictBanner
        title="Variant B is very likely better"
        tone="winner"
        stats={[
          { label: 'Chance to Beat', value: '98.7%' },
          { label: 'Uplift', value: '+19.4%', isPositive: true },
        ]}
      />,
    );

    const terms = Array.from(container.querySelectorAll('dt'), (term) => term.textContent);
    const values = Array.from(container.querySelectorAll('dd'));
    expect(terms).toEqual(['Chance to Beat', 'Uplift']);
    expect(values.map((value) => value.textContent)).toEqual(['98.7%', '+19.4%']);
    expect(values.map((value) => value.dataset.positive)).toEqual([undefined, 'true']);
  });

  it('leaves out the message, stats and actions when there are none', () => {
    const { container } = render(<VerdictBanner title="Waiting for data" />);

    expect(container.querySelector('p')).toBeNull();
    expect(container.querySelector('dl')).toBeNull();
    expect(container.querySelector('.dx-verdict__actions')).toBeNull();
  });

  it('holds actions and takes a heading level, class and props', () => {
    render(
      <VerdictBanner
        title="Variant B won"
        headingLevel={3}
        actions={<Button variant="primary">Ship Variant B</Button>}
        className="experiment-verdict"
        id="verdict"
      />,
    );

    const section = screen.getByRole('region', { name: 'Variant B won' });
    expect(screen.getByRole('heading', { level: 3 })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ship Variant B' })).toBeTruthy();
    expect(section.className).toBe('dx-verdict experiment-verdict');
    expect(section.id).toBe('verdict');
  });
});
