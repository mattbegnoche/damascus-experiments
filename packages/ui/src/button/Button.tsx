import type { ButtonHTMLAttributes, ReactElement, ReactNode, Ref } from 'react';
import type { IconName } from '../icons/glyphs';
import { Icon } from '../icons/Icon';
import { cx } from '../internal/cx';

/**
 * - `primary`: the one red action on a screen, such as New Experiment.
 * - `neutral`: every other action.
 * - `plain`: a quiet action inside a row, usually icon-only.
 * - `destructive`: an action that deletes, such as Delete Workspace….
 */
export type ButtonVariant = 'primary' | 'neutral' | 'plain' | 'destructive';

const LEADING_ICON_SIZE = 15;
const TRAILING_ICON_SIZE = 13;

interface ButtonOwnProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Defaults to `neutral`. */
  variant?: ButtonVariant;
  /** An icon before the label, at button size. */
  icon?: IconName;
  /** An icon after the label at menu size, such as `down` on a button that opens a menu. */
  trailingIcon?: IconName;
  ref?: Ref<HTMLButtonElement>;
}

export interface TextButtonProps extends ButtonOwnProps {
  /** The label, in Title Case. */
  children: ReactNode;
}

export interface IconButtonProps extends ButtonOwnProps {
  children?: undefined;
  icon: IconName;
  /** Names the action, since there is no text to read. */
  'aria-label': string;
}

export type ButtonProps = TextButtonProps | IconButtonProps;

/** A push button. It is `type="button"` unless told otherwise, so it never submits a form by accident. */
export function Button({
  variant = 'neutral',
  icon,
  trailingIcon,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps): ReactElement {
  const isIconOnly = children === undefined;
  return (
    <button
      {...rest}
      type={type}
      className={cx('dx-button', className)}
      data-variant={variant}
      data-icon-only={isIconOnly ? 'true' : undefined}
    >
      {icon !== undefined && <Icon name={icon} size={LEADING_ICON_SIZE} />}
      {children}
      {trailingIcon !== undefined && <Icon name={trailingIcon} size={TRAILING_ICON_SIZE} />}
    </button>
  );
}
