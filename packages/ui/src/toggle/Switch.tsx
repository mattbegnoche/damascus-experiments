import type { ButtonHTMLAttributes, MouseEvent, ReactElement, Ref } from 'react';
import { cx } from '../internal/cx';
import { useControllableState } from '../internal/useControllableState';

export interface SwitchProps
  extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'type' | 'role' | 'value' | 'defaultValue' | 'onChange' | 'children'
  > {
  /** On or off, when the caller owns the state. */
  checked?: boolean;
  /** The starting state when the switch owns it. Defaults to off. */
  defaultChecked?: boolean;
  /** Called with the new state on every flip. */
  onCheckedChange?: (isChecked: boolean) => void;
  ref?: Ref<HTMLButtonElement>;
}

/**
 * An on/off switch for a setting that applies at once. Name it with
 * `aria-label`, `aria-labelledby` or a `<label htmlFor>`.
 */
export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  onClick,
  className,
  ...rest
}: SwitchProps): ReactElement {
  const [isChecked, setChecked] = useControllableState(checked, defaultChecked, onCheckedChange);

  function handleClick(event: MouseEvent<HTMLButtonElement>): void {
    onClick?.(event);
    if (!event.defaultPrevented) {
      setChecked(!isChecked);
    }
  }

  return (
    <button
      {...rest}
      type="button"
      role="switch"
      aria-checked={isChecked}
      className={cx('dx-switch', className)}
      onClick={handleClick}
    >
      <span className="dx-switch__thumb" />
    </button>
  );
}
