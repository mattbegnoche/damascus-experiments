import {
  type DialogHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SyntheticEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { cx } from '../internal/cx';

/**
 * - `alert`: a short question with its buttons stacked under it, such as
 *   "Delete the draft?". Screen readers announce it as an alert.
 * - `sheet`: a wider dialog with more to it, such as Declare Winner, with
 *   its buttons in a row at the end.
 */
export type DialogLayout = 'alert' | 'sheet';

export interface DialogProps
  extends Omit<
    DialogHTMLAttributes<HTMLDialogElement>,
    'open' | 'title' | 'role' | 'onClose' | 'onCancel' | 'children'
  > {
  /** Whether the dialog shows. The caller owns this. */
  isOpen: boolean;
  /**
   * Asks the caller to set `isOpen` to false: on Escape, or after the browser
   * closed the dialog itself. The dialog relies on the caller doing so.
   */
  onClose: () => void;
  /** The question or title, which also names the dialog. */
  title: ReactNode;
  /** What happens next, which also describes the dialog. */
  description?: ReactNode;
  /** Defaults to `alert`. */
  layout?: DialogLayout;
  /** More content between the description and the buttons, such as fields. */
  children?: ReactNode;
  /**
   * The buttons. In an alert the main action comes first; in a sheet it comes
   * last. Focus goes to the first, or to the one with `data-autofocus`: give
   * it to Cancel in a dialog that deletes or can't be undone.
   */
  actions: ReactNode;
}

/**
 * A modal dialog. It is a native `<dialog>` opened with `showModal()`, so the
 * browser puts it above the page, makes the page behind it inert, moves focus
 * into it and back out, and turns Escape into a request to close. It is only
 * in the page while open, so each opening starts fresh.
 */
export function Dialog({
  isOpen,
  onClose,
  title,
  description,
  layout = 'alert',
  children,
  actions,
  className,
  ...rest
}: DialogProps): ReactElement | null {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  // Kept until the browser has closed the dialog, so focus can go back where it came from.
  const [isRendered, setIsRendered] = useState(isOpen);
  if (isOpen && !isRendered) {
    setIsRendered(true);
  }

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (isOpen && dialog && !dialog.open) {
      dialog.showModal();
      // React keeps autoFocus to itself, so the browser can't see it; this attribute it can.
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    } else if (!isOpen && dialog?.open) {
      dialog.close();
    }
  }, [isOpen]);

  if (!isRendered) {
    return null;
  }

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>): void {
    // The caller decides, so its state and the dialog never disagree.
    event.preventDefault();
    onClose();
  }

  function handleClose(): void {
    // A close that lands after the dialog opened again is stale.
    if (ref.current?.open) {
      return;
    }
    setIsRendered(false);
    if (isOpen) {
      onClose();
    }
  }

  const hasDescription = description !== undefined && description !== null;
  return (
    <dialog
      {...rest}
      ref={ref}
      role={layout === 'alert' ? 'alertdialog' : undefined}
      aria-labelledby={titleId}
      aria-describedby={hasDescription ? descriptionId : undefined}
      className={cx('dx-dialog', className)}
      data-layout={layout}
      onCancel={handleCancel}
      onClose={handleClose}
    >
      <h2 id={titleId} className="dx-dialog__title">
        {title}
      </h2>
      {hasDescription && (
        <p id={descriptionId} className="dx-dialog__description">
          {description}
        </p>
      )}
      {children}
      <div className="dx-dialog__actions">{actions}</div>
    </dialog>
  );
}
