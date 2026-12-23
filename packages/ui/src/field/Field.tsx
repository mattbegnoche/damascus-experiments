import { type AriaAttributes, type ReactElement, type ReactNode, useId } from 'react';
import { cx } from '../internal/cx';

/** The label and messages every form field takes. */
export interface FieldOwnProps {
  /** Names the control. Title Case, like other UI labels. */
  label: ReactNode;
  /** Hides the label on screen but keeps it as the control's name, for rows that already say what the field is. */
  isLabelHidden?: boolean;
  /** Help shown under the control; it also describes the control to screen readers. */
  hint?: ReactNode;
  /** What is wrong with the value. It marks the control invalid and describes it. */
  error?: ReactNode;
}

interface FieldControlOptions {
  id: string | undefined;
  hint: ReactNode;
  error: ReactNode;
  describedBy: string | undefined;
  invalid: AriaAttributes['aria-invalid'];
}

interface FieldControl {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': AriaAttributes['aria-invalid'];
}

/** Whether React would draw anything for a message, so `error={isBad && '…'}` works. */
function isShown(message: ReactNode): boolean {
  return (
    message !== undefined && message !== null && typeof message !== 'boolean' && message !== ''
  );
}

const hintId = (controlId: string): string => `${controlId}-hint`;
const errorId = (controlId: string): string => `${controlId}-error`;

/** The id, description and validity for a field's control, joined with any the caller set. */
export function useFieldControl({
  id,
  hint,
  error,
  describedBy,
  invalid,
}: FieldControlOptions): FieldControl {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hasError = isShown(error);
  const descriptions = [
    describedBy,
    isShown(hint) ? hintId(controlId) : undefined,
    hasError ? errorId(controlId) : undefined,
  ].filter((part): part is string => part !== undefined && part !== '');
  return {
    id: controlId,
    'aria-describedby': descriptions.length > 0 ? descriptions.join(' ') : undefined,
    'aria-invalid': hasError ? true : invalid,
  };
}

interface FieldFrameProps extends FieldOwnProps {
  controlId: string;
  className: string | undefined;
  children: ReactNode;
}

/** Lays out a label, the control and its messages. */
export function FieldFrame({
  controlId,
  label,
  isLabelHidden = false,
  hint,
  error,
  className,
  children,
}: FieldFrameProps): ReactElement {
  return (
    <div className={cx('dx-field', className)}>
      <label
        htmlFor={controlId}
        className={isLabelHidden ? 'dx-visually-hidden' : 'dx-field__label'}
      >
        {label}
      </label>
      {children}
      {isShown(hint) && (
        <p id={hintId(controlId)} className="dx-field__hint">
          {hint}
        </p>
      )}
      {isShown(error) && (
        <p id={errorId(controlId)} className="dx-field__error">
          {error}
        </p>
      )}
    </div>
  );
}
