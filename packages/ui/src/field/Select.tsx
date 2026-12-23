import type { ReactElement, ReactNode, Ref, SelectHTMLAttributes } from 'react';
import { Icon } from '../icons/Icon';
import { FieldFrame, type FieldOwnProps, useFieldControl } from './Field';

const POP_UP_ICON_SIZE = 12;

export interface SelectProps
  extends FieldOwnProps,
    Omit<SelectHTMLAttributes<HTMLSelectElement>, 'multiple' | 'size' | 'children'> {
  /** `<option>` and `<optgroup>` elements. */
  children: ReactNode;
  ref?: Ref<HTMLSelectElement>;
}

/**
 * A pop-up button for picking one value. It is a native `<select>`, so the
 * menu, keyboard and screen reader support are the platform's own.
 * `className` goes on the field; every other prop goes on the select.
 */
export function Select({
  label,
  isLabelHidden,
  hint,
  error,
  className,
  id,
  children,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...rest
}: SelectProps): ReactElement {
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
      <span className="dx-select">
        <select {...rest} {...control} className="dx-select__control">
          {children}
        </select>
        <Icon name="updown" size={POP_UP_ICON_SIZE} className="dx-select__icon" />
      </span>
    </FieldFrame>
  );
}
