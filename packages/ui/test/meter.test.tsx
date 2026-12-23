import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChanceMeter, Meter } from '../src';

function fillWidth(meter: HTMLElement): string {
  const fill = meter.querySelector<HTMLElement>('.dx-meter__fill');
  if (fill === null) {
    throw new Error('Meter has no fill');
  }
  return fill.style.width;
}

describe('Meter', () => {
  it('is a named meter from 0 to 100 that fills to its value', () => {
    render(<Meter aria-label="Progress to 99%" value={61} />);

    const meter = screen.getByRole('meter', { name: 'Progress to 99%' });
    expect(meter.getAttribute('aria-valuenow')).toBe('61');
    expect(meter.getAttribute('aria-valuemin')).toBe('0');
    expect(meter.getAttribute('aria-valuemax')).toBe('100');
    expect(fillWidth(meter)).toBe('61%');
    expect(meter.dataset.tone).toBe('accent');
  });

  it('fills in proportion within its own range', () => {
    render(<Meter aria-label="Days run" value={30} min={20} max={60} />);

    expect(fillWidth(screen.getByRole('meter'))).toBe('25%');
  });

  it.each([
    [140, '100', '100%'],
    [-5, '0', '0%'],
    [Number.NaN, '0', '0%'],
  ])('keeps %s inside the range', (value, valueNow, width) => {
    render(<Meter aria-label="Usage" value={value} />);

    const meter = screen.getByRole('meter');
    expect(meter.getAttribute('aria-valuenow')).toBe(valueNow);
    expect(fillWidth(meter)).toBe(width);
  });

  it('stays empty when its range is empty', () => {
    render(<Meter aria-label="Usage" value={5} min={10} max={10} />);

    expect(fillWidth(screen.getByRole('meter'))).toBe('0%');
  });

  it('speaks its value text and takes a tone, class and props', () => {
    render(
      <Meter
        aria-label="Pageviews this month"
        value={72}
        valueText="72,000 of 100,000"
        tone="positive"
        className="usage-meter"
        title="Resets Jan 1"
      />,
    );

    const meter = screen.getByRole('meter', { name: 'Pageviews this month' });
    expect(meter.getAttribute('aria-valuetext')).toBe('72,000 of 100,000');
    expect(meter.dataset.tone).toBe('positive');
    expect(meter.className).toBe('dx-meter usage-meter');
    expect(meter.getAttribute('title')).toBe('Resets Jan 1');
  });

  it('asks for a name', () => {
    // @ts-expect-error: a meter needs aria-label or aria-labelledby.
    const unnamed = <Meter value={10} />;

    expect(unnamed.props).toEqual({ value: 10 });
  });
});

describe('ChanceMeter', () => {
  it('shows the chance to beat control as a percent with one decimal', () => {
    const { container } = render(<ChanceMeter chance={0.987} />);

    const meter = screen.getByRole('meter', { name: 'Chance to beat control' });
    const shown = container.querySelector('.dx-chance__value');
    expect(meter.getAttribute('aria-valuenow')).toBe('98.7');
    expect(meter.getAttribute('aria-valuetext')).toBe('98.7%');
    expect(fillWidth(meter)).toBe('98.7%');
    expect(shown?.textContent).toBe('98.7%');
    expect(shown?.getAttribute('aria-hidden')).toBe('true');
  });

  it.each([
    [0.95, 'accent'],
    [0.999, 'accent'],
    [0.9499, 'neutral'],
    [0.5, 'neutral'],
  ])('turns red from 95%%: %s is %s', (chance, tone) => {
    render(<ChanceMeter chance={chance} />);

    expect(screen.getByRole('meter').dataset.tone).toBe(tone);
  });

  it('takes another threshold', () => {
    render(<ChanceMeter chance={0.97} threshold={0.99} />);

    expect(screen.getByRole('meter').dataset.tone).toBe('neutral');
  });

  it.each([
    [1.2, '100.0%'],
    [-0.1, '0.0%'],
    [Number.NaN, '0.0%'],
  ])('keeps a chance of %s between 0 and 1', (chance, text) => {
    render(<ChanceMeter chance={chance} />);

    expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe(text);
  });

  it('takes its own name and class', () => {
    const { container } = render(
      <ChanceMeter chance={0.62} aria-label="Chance B beats A" className="row-chance" />,
    );

    expect(screen.getByRole('meter', { name: 'Chance B beats A' })).toBeTruthy();
    expect(container.firstElementChild?.className).toBe('dx-chance row-chance');
  });
});
