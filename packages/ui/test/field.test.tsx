import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type ReactElement, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SearchField, Select, TextField } from '../src';

function ControlledName(): ReactElement {
  const [name, setName] = useState('');
  return (
    <>
      <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} />
      <output>{name}</output>
    </>
  );
}

describe('TextField', () => {
  it('is a text input named by its visible label', () => {
    render(<TextField label="Name" />);

    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input.getAttribute('type')).toBe('text');
    expect(screen.getByText('Name').className).toBe('dx-field__label');
  });

  it('takes another input type', () => {
    render(<TextField label="Email" type="email" />);

    expect(screen.getByRole('textbox', { name: 'Email' }).getAttribute('type')).toBe('email');
  });

  it('describes the input with its hint', () => {
    render(<TextField label="Page" hint="Where the test runs" />);

    expect(
      screen.getByRole('textbox', { name: 'Page', description: 'Where the test runs' }),
    ).toBeTruthy();
  });

  it('marks the input invalid and describes it with the error', () => {
    render(<TextField label="Page" hint="Where the test runs" error="Enter a URL on acme.com" />);

    const input = screen.getByRole('textbox', {
      name: 'Page',
      description: 'Where the test runs Enter a URL on acme.com',
    });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Enter a URL on acme.com').className).toBe('dx-field__error');
  });

  it.each([false, null, ''])('treats an error of %j as no error', (error) => {
    const { container } = render(<TextField label="Page" error={error} />);

    const input = screen.getByRole('textbox', { name: 'Page' });
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(input.getAttribute('aria-describedby')).toBeNull();
    expect(container.querySelector('.dx-field__error')).toBeNull();
  });

  it('keeps aria-invalid the caller set when there is no error message', () => {
    render(<TextField label="Page" aria-invalid="true" />);

    expect(screen.getByRole('textbox', { name: 'Page' }).getAttribute('aria-invalid')).toBe('true');
  });

  it('keeps a description the caller points at', () => {
    render(
      <>
        <p id="pricing-note">Billed monthly</p>
        <TextField label="Seats" hint="Up to 20" aria-describedby="pricing-note" />
      </>,
    );

    expect(screen.getByRole('textbox', { description: 'Billed monthly Up to 20' })).toBeTruthy();
  });

  it('can hide its label on screen and keep it as the name', () => {
    render(<TextField label="Days" isLabelHidden />);

    expect(screen.getByRole('textbox', { name: 'Days' })).toBeTruthy();
    expect(screen.getByText('Days').className).toBe('dx-visually-hidden');
  });

  it('uses the id it is given, or a unique one', () => {
    render(
      <>
        <TextField label="First" id="first-field" />
        <TextField label="Second" />
        <TextField label="Third" />
      </>,
    );

    const second = screen.getByRole('textbox', { name: 'Second' });
    const third = screen.getByRole('textbox', { name: 'Third' });
    expect(screen.getByRole('textbox', { name: 'First' }).id).toBe('first-field');
    expect(second.id).not.toBe('');
    expect(second.id).not.toBe(third.id);
  });

  it('reports what is typed', async () => {
    const user = userEvent.setup();
    render(<ControlledName />);

    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Hero CTA');

    expect(screen.getByRole('status').textContent).toBe('Hero CTA');
  });

  it('puts the caller class on the field, the ref on the input, and can use monospace', () => {
    const ref = createRef<HTMLInputElement>();
    const { container } = render(
      <TextField
        label="URL"
        className="rule-field"
        ref={ref}
        isMonospace
        defaultValue="acme.com/"
      />,
    );

    const input = screen.getByRole('textbox', { name: 'URL' });
    expect(container.firstElementChild?.className).toBe('dx-field rule-field');
    expect(ref.current).toBe(input);
    expect(input.dataset.mono).toBe('true');
  });
});

describe('SearchField', () => {
  it('is a search box named by its aria-label, with a decorative icon', () => {
    const { container } = render(<SearchField aria-label="Search experiments" />);

    const input = screen.getByRole('searchbox', { name: 'Search experiments' });
    expect(input.getAttribute('placeholder')).toBe('Search');
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('takes its own placeholder, class and ref', () => {
    const ref = createRef<HTMLInputElement>();
    const { container } = render(
      <SearchField
        aria-label="Search clients"
        placeholder="Search clients"
        className="toolbar-search"
        ref={ref}
      />,
    );

    const input = screen.getByRole('searchbox', { name: 'Search clients' });
    expect(input.getAttribute('placeholder')).toBe('Search clients');
    expect(container.firstElementChild?.className).toBe('dx-search toolbar-search');
    expect(ref.current).toBe(input);
  });

  it('reports what is typed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchField aria-label="Search experiments" onChange={onChange} />);

    await user.type(screen.getByRole('searchbox'), 'hero');

    expect(onChange).toHaveBeenCalledTimes(4);
  });
});

describe('Select', () => {
  it('is a native pop-up named by its label', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Select label="Match" defaultValue="contains" onChange={onChange}>
        <option value="contains">contains</option>
        <option value="is">is</option>
      </Select>,
    );

    const select = screen.getByRole('combobox', { name: 'Match' });
    await user.selectOptions(select, 'is');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect((select as HTMLSelectElement).value).toBe('is');
  });

  it('describes itself with its hint and error, and can hide its label', () => {
    render(
      <Select label="Goal" isLabelHidden hint="Counted once per visitor" error="Pick a goal">
        <option value="">None</option>
      </Select>,
    );

    const select = screen.getByRole('combobox', {
      name: 'Goal',
      description: 'Counted once per visitor Pick a goal',
    });
    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Goal').className).toBe('dx-visually-hidden');
  });

  it('draws the pop-up arrows as decoration and passes the ref to the select', () => {
    const ref = createRef<HTMLSelectElement>();
    const { container } = render(
      <Select label="Sort" ref={ref} className="sort-field">
        <option value="newest">Newest</option>
      </Select>,
    );

    expect(ref.current).toBe(screen.getByRole('combobox', { name: 'Sort' }));
    expect(container.querySelector('.dx-select svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.firstElementChild?.className).toBe('dx-field sort-field');
  });
});
