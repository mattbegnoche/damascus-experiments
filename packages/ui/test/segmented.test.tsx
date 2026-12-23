import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SegmentedControl, type SegmentedOption } from '../src';

type Appearance = 'system' | 'light' | 'dark';

const APPEARANCES: readonly SegmentedOption<Appearance>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const WITH_DISABLED: readonly SegmentedOption<string>[] = [
  { value: 'all', label: 'All' },
  { value: 'running', label: 'Running', isDisabled: true },
  { value: 'drafts', label: 'Drafts' },
  { value: 'archived', label: 'Archived', isDisabled: true },
];

function checkedState(): Record<string, boolean> {
  return Object.fromEntries(
    screen
      .getAllByRole<HTMLInputElement>('radio')
      .map((radio) => [radio.labels?.[0]?.textContent ?? '', radio.checked]),
  );
}

function ControlledAppearance(): ReactElement {
  const [appearance, setAppearance] = useState<Appearance>('dark');
  return (
    <>
      <SegmentedControl
        aria-label="Appearance"
        options={APPEARANCES}
        value={appearance}
        onValueChange={setAppearance}
      />
      <output>{appearance}</output>
    </>
  );
}

describe('SegmentedControl', () => {
  it('is a named group of radio buttons with one checked', () => {
    render(
      <SegmentedControl aria-label="Appearance" options={APPEARANCES} defaultValue="system" />,
    );

    expect(screen.getByRole('radiogroup', { name: 'Appearance' })).toBeTruthy();
    expect(checkedState()).toEqual({ System: true, Light: false, Dark: false });
  });

  it('can be named by a heading', () => {
    render(
      <>
        <h2 id="appearance-heading">Appearance</h2>
        <SegmentedControl aria-labelledby="appearance-heading" options={APPEARANCES} />
      </>,
    );

    expect(screen.getByRole('radiogroup', { name: 'Appearance' })).toBeTruthy();
    expect(checkedState()).toEqual({ System: false, Light: false, Dark: false });
  });

  it('checks a segment on click and reports it', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <SegmentedControl
        aria-label="Appearance"
        options={APPEARANCES}
        defaultValue="system"
        onValueChange={onValueChange}
      />,
    );

    await user.click(screen.getByText('Dark'));

    expect(onValueChange).toHaveBeenCalledWith('dark');
    expect(checkedState()).toEqual({ System: false, Light: false, Dark: true });
  });

  it('is one stop in the tab order, at the checked segment', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SegmentedControl aria-label="Appearance" options={APPEARANCES} defaultValue="light" />
        <button type="button">Done</button>
      </>,
    );

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Light' }));

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Done' }));
  });

  it('moves the check and focus with the arrow keys, wrapping at the ends', async () => {
    const user = userEvent.setup();
    render(<SegmentedControl aria-label="Appearance" options={APPEARANCES} defaultValue="light" />);

    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(checkedState()).toEqual({ System: false, Light: false, Dark: true });

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'System' }));

    await user.keyboard('{ArrowLeft}');
    expect(checkedState()).toEqual({ System: false, Light: false, Dark: true });

    await user.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Light' }));
  });

  it('skips disabled segments and ignores clicks on them', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <SegmentedControl
        aria-label="Filter"
        options={WITH_DISABLED}
        defaultValue="all"
        onValueChange={onValueChange}
      />,
    );

    await user.click(screen.getByText('Running'));
    expect(onValueChange).not.toHaveBeenCalled();

    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Drafts' }));

    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'All' }));
  });

  it("does not move when the caller's key handler prevents it", async () => {
    const user = userEvent.setup();
    render(
      <SegmentedControl
        aria-label="Appearance"
        options={APPEARANCES}
        defaultValue="light"
        onKeyDown={(event) => event.preventDefault()}
      />,
    );

    await user.tab();
    await user.keyboard('{ArrowRight}');

    expect(checkedState()).toEqual({ System: false, Light: true, Dark: false });
  });

  it('follows the value its owner passes in', async () => {
    const user = userEvent.setup();
    render(<ControlledAppearance />);

    await user.click(screen.getByText('System'));

    expect(screen.getByRole('status').textContent).toBe('system');
    expect(checkedState()).toEqual({ System: true, Light: false, Dark: false });
  });

  it('gives its radios a shared name, which a form can set', () => {
    render(
      <>
        <SegmentedControl aria-label="Appearance" options={APPEARANCES} />
        <SegmentedControl aria-label="Theme" options={APPEARANCES} name="theme" />
      </>,
    );

    const [first, second] = screen.getAllByRole('radiogroup');
    const names = (group: HTMLElement | undefined): string[] =>
      Array.from(group?.querySelectorAll('input') ?? [], (input) => input.name);
    expect(new Set(names(first)).size).toBe(1);
    expect(names(first)[0]).not.toBe('');
    expect(names(second)).toEqual(['theme', 'theme', 'theme']);
  });

  it('adds the caller class to the group', () => {
    render(
      <SegmentedControl
        aria-label="Appearance"
        options={APPEARANCES}
        className="settings-picker"
      />,
    );

    expect(screen.getByRole('radiogroup').className).toBe('dx-segmented settings-picker');
  });

  it('asks for a name', () => {
    // @ts-expect-error: a segmented control needs aria-label or aria-labelledby.
    const unnamed = <SegmentedControl options={APPEARANCES} />;

    expect(unnamed.props).toEqual({ options: APPEARANCES });
  });
});
