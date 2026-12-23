import type { InputHTMLAttributes, ReactElement, Ref } from 'react';
import { FieldFrame, type FieldOwnProps, useFieldControl } from './Field';

export type TextFieldType = 'text' | 'email' | 'url' | 'password' | 'tel' | 'number';

export interface TextFieldProps
  extends FieldOwnProps,
    Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'children'> {
  /** Defaults to `text`. */
  type?: TextFieldType;
  /** Monospace, for URLs, selectors and code. */
  isMonospace?: boolean;
  ref?: Ref<HTMLInputElement>;
}

/**
 * A labelled text input with an optional hint and error. `className` goes on
 * the field; every other prop goes on the input.
 */
export function TextField({
  label,
  isLabelHidden,
  hint,
  error,
  className,
  id,
  type = 'text',
  isMonospace = false,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...rest
}: TextFieldProps): ReactElement {
  const control = useFieldControl({ id, hint, error, describedBy, invalid });
  return (
    <FieldFrame
      controlId={control.id}
      label={label}
      isLabelHidden={isLabelHidden}
      hint={hint}
      error={error}
      className={className}
    >
      <input
        {...rest}
        {...control}
        type={type}
        className="dx-input"
        data-mono={isMonospace ? 'true' : undefined}
      />
    </FieldFrame>
  );
}
