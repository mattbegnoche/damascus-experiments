import type { ReactElement, Ref, TextareaHTMLAttributes } from 'react';
import { FieldFrame, type FieldOwnProps, useFieldControl } from './Field';

const DEFAULT_ROWS = 3;

export interface TextAreaProps
  extends FieldOwnProps,
    Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'children'> {
  ref?: Ref<HTMLTextAreaElement>;
}

/**
 * A labelled text box for a few lines, such as a hypothesis or a note, with
 * an optional hint and error. `className` goes on the field; every other prop
 * goes on the text box.
 */
export function TextArea({
  label,
  isLabelHidden,
  hint,
  error,
  className,
  id,
  rows = DEFAULT_ROWS,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...rest
}: TextAreaProps): ReactElement {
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
      <textarea {...rest} {...control} rows={rows} className="dx-input dx-textarea" />
    </FieldFrame>
  );
}
