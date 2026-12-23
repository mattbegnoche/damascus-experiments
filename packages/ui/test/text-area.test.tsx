import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type ReactElement, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { TextArea } from '../src';

function ControlledHypothesis(): ReactElement {
  const [text, setText] = useState('');
  return (
    <>
      <TextArea label="Hypothesis" value={text} onChange={(event) => setText(event.target.value)} />
      <output>{text}</output>
    </>
  );
}

describe('TextArea', () => {
  it('is a multi-line text box named by its visible label', () => {
    render(<TextArea label="Hypothesis" />);

    const textArea = screen.getByRole('textbox', { name: 'Hypothesis' });
    expect(textArea.tagName).toBe('TEXTAREA');
    expect(textArea.className).toBe('dx-input dx-textarea');
    expect(textArea.getAttribute('rows')).toBe('3');
  });

  it('reports what is typed, new lines included', async () => {
    const user = userEvent.setup();
    render(<ControlledHypothesis />);

    await user.type(screen.getByRole('textbox', { name: 'Hypothesis' }), 'Shorter{Enter}wins');

    expect(screen.getByRole('status').textContent).toBe('Shorter\nwins');
  });

  it('describes the text box with its hint and error, and marks it invalid', () => {
    render(
      <TextArea label="Note" hint="Shown in the history" error="Keep it under 2,000 characters" />,
    );

    const textArea = screen.getByRole('textbox', {
      name: 'Note',
      description: 'Shown in the history Keep it under 2,000 characters',
    });
    expect(textArea.getAttribute('aria-invalid')).toBe('true');
  });

  it('takes a number of rows and passes its ref to the text box', () => {
    const ref = createRef<HTMLTextAreaElement>();
    render(<TextArea label="Note" rows={5} ref={ref} />);

    expect(ref.current?.getAttribute('rows')).toBe('5');
  });
});
