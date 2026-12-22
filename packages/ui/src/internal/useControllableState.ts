import { useCallback, useState } from 'react';

/**
 * State a component owns unless its caller passes `value`, in which case the
 * caller owns it and hears about every change through `onChange`.
 */
export function useControllableState<T>(
  value: T | undefined,
  defaultValue: T,
  onChange: ((next: T) => void) | undefined,
): readonly [T, (next: T) => void] {
  const [ownValue, setOwnValue] = useState(defaultValue);
  const isControlled = value !== undefined;
  const setValue = useCallback(
    (next: T): void => {
      if (!isControlled) {
        setOwnValue(next);
      }
      onChange?.(next);
    },
    [isControlled, onChange],
  );
  return [isControlled ? value : ownValue, setValue];
}
