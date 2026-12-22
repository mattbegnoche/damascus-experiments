import { type HTMLAttributes, type ReactElement, type ReactNode, useId } from 'react';
import { cx } from '../internal/cx';
import { useControllableState } from '../internal/useControllableState';

export interface SegmentedOption<T extends string> {
  readonly value: T;
  /** Title Case, like other UI labels. */
  readonly label: ReactNode;
  readonly isDisabled?: boolean;
}

interface SegmentedControlOwnProps<T extends string>
  extends Omit<HTMLAttributes<HTMLDivElement>, 'role' | 'defaultValue' | 'onChange' | 'children'> {
  options: readonly SegmentedOption<T>[];
  /** The checked option, when the caller owns the state. */
  value?: T;
  /** The option checked at first, when the control owns the state. */
  defaultValue?: T;
  /** Called with the newly checked option. */
  onValueChange?: (value: T) => void;
  /** The radio group's name, when the choice is sent with a form. */
  name?: string;
}

/** A segmented control needs a name, from `aria-label` or a visible heading. */
export type SegmentedControlProps<T extends string> = SegmentedControlOwnProps<T> &
  ({ 'aria-label': string } | { 'aria-labelledby': string });

/**
 * Picks one of a few options, such as System, Light or Dark. Each segment is
 * a native radio button, so Tab reaches the checked one and the arrow keys
 * move the check, skipping disabled segments.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  defaultValue,
  onValueChange,
  name,
  className,
  ...rest
}: SegmentedControlProps<T>): ReactElement {
  const generatedName = useId();
  const [selected, select] = useControllableState<T | undefined, T>(
    value,
    defaultValue,
    onValueChange,
  );

  return (
    <div {...rest} role="radiogroup" className={cx('dx-segmented', className)}>
      {options.map((option) => (
        <label key={option.value} className="dx-segmented__option">
          <input
            type="radio"
            name={name ?? generatedName}
            value={option.value}
            checked={option.value === selected}
            disabled={option.isDisabled}
            className="dx-segmented__input"
            onChange={() => select(option.value)}
          />
          <span className="dx-segmented__segment">{option.label}</span>
        </label>
      ))}
    </div>
  );
}
