import { Button, Dialog } from '@damascus/ui';
import type { ReactElement } from 'react';
import type { ConfirmCopy } from './action-copy';

interface ConfirmDialogProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly copy: ConfirmCopy;
  /** The button that does it, such as Delete Draft. */
  readonly confirmLabel: string;
  readonly onConfirm: () => void;
  readonly isPending: boolean;
  /** Why the Worker refused, shown above the buttons. */
  readonly error: string | null;
}

/**
 * Asks before something that can't be undone. Cancel takes the focus, so
 * Enter alone never does it.
 */
export function ConfirmDialog({
  isOpen,
  onClose,
  copy,
  confirmLabel,
  onConfirm,
  isPending,
  error,
}: ConfirmDialogProps): ReactElement {
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={copy.title}
      description={copy.description}
      actions={
        <>
          <Button variant="primary" onClick={onConfirm} disabled={isPending}>
            {confirmLabel}
          </Button>
          <Button data-autofocus onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      {error !== null && (
        <p role="alert" className="app-dialog-error">
          {error}
        </p>
      )}
    </Dialog>
  );
}
