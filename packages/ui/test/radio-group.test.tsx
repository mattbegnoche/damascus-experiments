import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RadioGroup, type RadioOption } from '../src';

type Winner = 'a' | 'b' | 'c';

const VARIANTS: readonly RadioOption<Winner>[] = [
  { value: 'a', label: 'Control', description: '“Build sites your team can edit”' },
  { value: 'b', label: 'Variant B', description: '98.7% chance to beat control' },
  { value: 'c', label: 'Variant C', isDisabled: true },
];

function ControlledWinner(): ReactElement {
  const [winner, setWinner] = useState<Winner>('b');
  return (
    <>
      <RadioGroup label="Winner" options={VARIANTS} value={winner} onValueChange={setWinner} />
      <output>{winner}</output>
    </>
  );
}

describe('RadioGroup', () => {
  it('is a radio group named by its visible label, with one radio per option', () => {
    render(<RadioGroup label="Winner" options={VARIANTS} defaultValue="a" />);

    expect(screen.getByRole('radiogroup', { name: 'Winner' })).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Control' })).toHaveProperty('checked', true);
  });

  it('names each radio by its label and describes it with its description', () => {
    render(<RadioGroup label="Winner" options={VARIANTS} defaultValue="a" />);

    expect(
      screen.getByRole('radio', { name: 'Variant B', description: '98.7% chance to beat control' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('radio', { name: 'Variant C' }).getAttribute('aria-describedby'),
    ).toBeNull();
  });

  it('checks an option on click and reports it to its owner', async () => {
    const user = userEvent.setup();
    render(<ControlledWinner />);

    await user.click(screen.getByText('Control'));

    expect(screen.getByRole('radio', { name: 'Control' })).toHaveProperty('checked', true);
    expect(screen.getByRole('status').textContent).toBe('a');
  });

  it('keeps its own choice when nobody owns the state', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <RadioGroup
        label="Winner"
        options={VARIANTS}
        defaultValue="a"
        onValueChange={onValueChange}
      />,
    );

    await user.click(screen.getByRole('radio', { name: 'Variant B' }));

    expect(screen.getByRole('radio', { name: 'Variant B' })).toHaveProperty('checked', true);
    expect(onValueChange).toHaveBeenCalledWith('b');
  });

  it('skips a disabled option', async () => {
    const user = userEvent.setup();
    render(<ControlledWinner />);

    await user.click(screen.getByText('Variant C'));

    expect(screen.getByRole('radio', { name: 'Variant C' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('status').textContent).toBe('b');
  });

  it('gives every radio the same name, so forms send one value', () => {
    render(<RadioGroup label="Winner" name="winner" options={VARIANTS} defaultValue="a" />);

    const names = screen.getAllByRole('radio').map((radio) => radio.getAttribute('name'));
    expect(new Set(names)).toEqual(new Set(['winner']));
  });

  it('can hide its label on screen and keep it as the name', () => {
    render(<RadioGroup label="Winner" isLabelHidden options={VARIANTS} defaultValue="a" />);

    expect(screen.getByText('Winner').className).toBe('dx-visually-hidden');
    expect(screen.getByRole('radiogroup', { name: 'Winner' })).toBeTruthy();
  });
});
