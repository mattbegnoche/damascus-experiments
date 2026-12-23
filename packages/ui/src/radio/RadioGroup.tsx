import { type ReactElement, type ReactNode, useId } from 'react';
import { cx } from '../internal/cx';
import { useControllableState } from '../internal/useControllableState';

export interface RadioOption<T extends string> {
  readonly value: T;
  /** Names the radio. Title Case, like other UI labels. */
  readonly label: ReactNode;
  /** A line under the label, which also describes the radio. */
  readonly description?: ReactNode;
  readonly isDisabled?: boolean;
}

export interface RadioGroupProps<T extends string> {
  /** Names the group. Title Case, like other UI labels. */
  label: ReactNode;
  /** Hides the label on screen but keeps it as the group's name. */
  isLabelHidden?: boolean;
  options: readonly RadioOption<T>[];
  /** The checked option, when the caller owns the state. */
  value?: T;
  /** The option checked at first, when the group owns the state. */
  defaultValue?: T;
  /** Called with the newly checked option. */
  onValueChange?: (value: T) => void;
  /** The radios' name, when the choice is sent with a form. */
  name?: string;
  className?: string;
}

interface RadioCardProps<T extends string> {
  readonly option: RadioOption<T>;
  readonly name: string;
  readonly isChecked: boolean;
  readonly onCheck: (value: T) => void;
}

function RadioCard<T extends string>({
  option,
  name,
  isChecked,
  onCheck,
}: RadioCardProps<T>): ReactElement {
  const labelId = useId();
  const descriptionId = useId();
  const hasDescription = option.description !== undefined && option.description !== null;
  return (
    <label className="dx-radio">
      <input
        type="radio"
        name={name}
        value={option.value}
        checked={isChecked}
        disabled={option.isDisabled}
        aria-labelledby={labelId}
        aria-describedby={hasDescription ? descriptionId : undefined}
        className="dx-radio__input"
        onChange={() => onCheck(option.value)}
      />
      <span className="dx-radio__text">
        <span id={labelId} className="dx-radio__label">
          {option.label}
        </span>
        {hasDescription && (
          <span id={descriptionId} className="dx-radio__description">
            {option.description}
          </span>
        )}
      </span>
    </label>
  );
}

/**
 * Picks one of a few options that each need a line of explanation, as cards,
 * such as which variant won. Each card holds a native radio button, so Tab
 * reaches the checked one and the arrow keys move the check.
 */
export function RadioGroup<T extends string>({
  label,
  isLabelHidden = false,
  options,
  value,
  defaultValue,
  onValueChange,
  name,
  className,
}: RadioGroupProps<T>): ReactElement {
  const generatedName = useId();
  const labelId = useId();
  const [selected, select] = useControllableState<T | undefined, T>(
    value,
    defaultValue,
    onValueChange,
  );

  return (
    <div role="radiogroup" aria-labelledby={labelId} className={cx('dx-radio-group', className)}>
      <span id={labelId} className={isLabelHidden ? 'dx-visually-hidden' : 'dx-field__label'}>
        {label}
      </span>
      {options.map((option) => (
        <RadioCard
          key={option.value}
          option={option}
          name={name ?? generatedName}
          isChecked={option.value === selected}
          onCheck={select}
        />
      ))}
    </div>
  );
}
