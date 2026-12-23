import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button, Dialog } from '../src';

interface DeleteDraftProps {
  readonly onDelete?: () => void;
}

/** The canvas's "Delete draft" confirmation, opened from a button. */
function DeleteDraft({ onDelete = () => undefined }: DeleteDraftProps): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setIsOpen(true)}>Delete Draft…</Button>
      <Dialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Delete the draft “Footer newsletter offer”?"
        description="It was never launched, so no results are lost. This can’t be undone."
        actions={
          <>
            <Button variant="destructive" onClick={onDelete}>
              Delete Draft
            </Button>
            <Button onClick={() => setIsOpen(false)}>Cancel</Button>
          </>
        }
      />
    </>
  );
}

function dialogElement(): HTMLDialogElement {
  const dialog = document.querySelector('dialog');
  if (!dialog) {
    throw new Error('No <dialog> rendered');
  }
  return dialog;
}

describe('Dialog', () => {
  it('renders nothing until it opens', () => {
    render(<DeleteDraft />);

    expect(document.querySelector('dialog')).toBeNull();
  });

  it('opens as a modal alert named by its title and described by its message', async () => {
    const user = userEvent.setup();
    render(<DeleteDraft />);

    await user.click(screen.getByRole('button', { name: 'Delete Draft…' }));

    const dialog = screen.getByRole('alertdialog', {
      name: 'Delete the draft “Footer newsletter offer”?',
      description: 'It was never launched, so no results are lost. This can’t be undone.',
    });
    expect(dialogElement().open).toBe(true);
    expect(dialog.dataset.layout).toBe('alert');
    expect(screen.getByRole('button', { name: 'Delete Draft' })).toBeTruthy();
  });

  it('closes when its own button says so, then goes away', async () => {
    const user = userEvent.setup();
    render(<DeleteDraft />);
    await user.click(screen.getByRole('button', { name: 'Delete Draft…' }));

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('stays open when it reopens before the browser finishes closing it', async () => {
    const onClose = vi.fn();
    const props = { onClose, title: 'Pause the test?', actions: null };
    const { rerender } = render(<Dialog {...props} isOpen />);

    rerender(<Dialog {...props} isOpen={false} />);
    rerender(<Dialog {...props} isOpen />);

    await waitFor(() => expect(dialogElement().open).toBe(true));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog', { name: 'Pause the test?' })).toBeTruthy();
  });

  it('asks its owner to close on Escape instead of closing by itself', async () => {
    const user = userEvent.setup();
    render(<DeleteDraft />);
    await user.click(screen.getByRole('button', { name: 'Delete Draft…' }));

    // Escape makes the browser fire a cancelable cancel event on the dialog.
    const cancel = new Event('cancel', { cancelable: true });
    fireEvent(dialogElement(), cancel);

    expect(cancel.defaultPrevented).toBe(true);
    expect(dialogElement().open).toBe(false);
  });

  it('tells its owner when the browser closes it anyway', async () => {
    const onClose = vi.fn();
    render(
      <Dialog
        isOpen
        onClose={onClose}
        title="Pause the test?"
        actions={<Button onClick={() => undefined}>Pause</Button>}
      />,
    );

    dialogElement().close();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('focuses the button marked to go first, such as Cancel in a dialog that deletes', () => {
    render(
      <Dialog
        isOpen
        onClose={() => undefined}
        title="Delete the draft?"
        actions={
          <>
            <Button variant="primary" onClick={() => undefined}>
              Delete Draft
            </Button>
            <Button data-autofocus onClick={() => undefined}>
              Cancel
            </Button>
          </>
        }
      />,
    );

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
  });

  it('runs the action its button names', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<DeleteDraft onDelete={onDelete} />);
    await user.click(screen.getByRole('button', { name: 'Delete Draft…' }));

    await user.click(screen.getByRole('button', { name: 'Delete Draft' }));

    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('lays out a sheet, for a dialog with more to it, as a plain dialog', () => {
    render(
      <Dialog
        isOpen
        layout="sheet"
        onClose={() => undefined}
        title="Declare Variant B the Winner"
        actions={<Button onClick={() => undefined}>Declare Winner</Button>}
      >
        <p>What happens next</p>
      </Dialog>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Declare Variant B the Winner' });
    expect(dialog.dataset.layout).toBe('sheet');
    expect(dialog.getAttribute('aria-describedby')).toBeNull();
    expect(screen.getByText('What happens next')).toBeTruthy();
  });

  it('keeps the class the caller gives it', () => {
    render(
      <Dialog
        isOpen
        className="app-declare"
        onClose={() => undefined}
        title="Declare a winner"
        actions={null}
      />,
    );

    expect(dialogElement().className).toBe('dx-dialog app-declare');
  });
});
