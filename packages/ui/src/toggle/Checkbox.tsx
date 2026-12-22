import type { InputHTMLAttributes, ReactElement, ReactNode, Ref } from 'react';
import { Icon } from '../icons/Icon';
import { cx } from '../internal/cx';

const CHECK_SIZE = 11;

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'children'> {
  /** The text next to the box, which also names it. */
  label: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/**
 * A checkbox with its label. It is a native checkbox, so forms, keyboard and
 * screen readers work as usual. `className` goes on the label; every other
 * prop goes on the input.
 */
export function Checkbox({ label, className, ...rest }: CheckboxProps): ReactElement {
  return (
    <label className={cx('dx-checkbox', className)}>
      <span className="dx-checkbox__box">
        <input {...rest} type="checkbox" className="dx-checkbox__input" />
        <Icon name="check" size={CHECK_SIZE} className="dx-checkbox__check" />
      </span>
      <span className="dx-checkbox__label">{label}</span>
    </label>
  );
}
