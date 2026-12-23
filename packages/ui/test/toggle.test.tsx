import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type MouseEvent, type ReactElement, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox, Switch } from '../src';

function ControlledSwitch(): ReactElement {
  const [isOn, setOn] = useState(false);
  return (
    <>
      <Switch aria-label="Open at login" checked={isOn} onCheckedChange={setOn} />
      <output>{isOn ? 'on' : 'off'}</output>
    </>
  );
}

describe('Switch', () => {
  it('is an off switch named by its aria-label', () => {
    render(<Switch aria-label="Open at login" />);

    const control = screen.getByRole('switch', { name: 'Open at login' });
    expect(control.getAttribute('aria-checked')).toBe('false');
    expect(control.getAttribute('type')).toBe('button');
  });

  it('starts on when asked to', () => {
    render(<Switch aria-label="Show in menu bar" defaultChecked />);

    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
  });

  it('flips on click and reports the new state', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Open at login" onCheckedChange={onCheckedChange} />);

    const control = screen.getByRole('switch');
    await user.click(control);

    expect(control.getAttribute('aria-checked')).toBe('true');
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('flips with Space when focused', async () => {
    const user = userEvent.setup();
    render(<Switch aria-label="Open at login" />);

    await user.tab();
    await user.keyboard(' ');

    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
  });

  it('follows the state its owner passes in', async () => {
    const user = userEvent.setup();
    render(<ControlledSwitch />);

    await user.click(screen.getByRole('switch'));

    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('status').textContent).toBe('on');
  });

  it('stays put while its owner keeps it off', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Open at login" checked={false} onCheckedChange={onCheckedChange} />);

    await user.click(screen.getByRole('switch'));

    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false');
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('does nothing while disabled', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Open at login" disabled onCheckedChange={onCheckedChange} />);

    await user.click(screen.getByRole('switch'));

    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it("runs the caller's onClick, which can cancel the flip", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn((event: MouseEvent) => event.preventDefault());
    render(<Switch aria-label="Open at login" onClick={onClick} />);

    await user.click(screen.getByRole('switch'));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false');
  });

  it('can be named by a label element, and takes a class and ref', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <>
        <label htmlFor="login-switch">Open at login</label>
        <Switch id="login-switch" ref={ref} className="row-switch" />
      </>,
    );

    const control = screen.getByRole('switch', { name: 'Open at login' });
    expect(ref.current).toBe(control);
    expect(control.className).toBe('dx-switch row-switch');
  });
});

describe('Checkbox', () => {
  it('is an unchecked checkbox named by its label', () => {
    render(<Checkbox label="Weekly summary" />);

    const box = screen.getByRole('checkbox', { name: 'Weekly summary' });
    expect((box as HTMLInputElement).checked).toBe(false);
  });

  it('toggles when its label is clicked and reports the change', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Checkbox label="Winner found" onChange={onChange} />);

    await user.click(screen.getByText('Winner found'));

    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('toggles with Space when focused', async () => {
    const user = userEvent.setup();
    render(<Checkbox label="Winner found" defaultChecked />);

    await user.tab();
    await user.keyboard(' ');

    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
  });

  it('cannot be changed while disabled', async () => {
    const user = userEvent.setup();
    render(<Checkbox label="Tracker problems" disabled />);

    await user.click(screen.getByText('Tracker problems'));

    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
  });

  it('draws its check mark as decoration and takes a class and ref', () => {
    const ref = createRef<HTMLInputElement>();
    const { container } = render(
      <Checkbox label="Approvals needed" className="alert-option" ref={ref} />,
    );

    expect(ref.current).toBe(screen.getByRole('checkbox'));
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.firstElementChild?.className).toBe('dx-checkbox alert-option');
  });
});
