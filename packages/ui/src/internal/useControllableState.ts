import { useCallback, useState } from 'react';

/**
 * State a component owns unless its caller passes `value`, in which case the
 * caller owns it and hears about every change through `onChange`. `Next` is
 * what the setter takes, when that is narrower than the state (a selection
 * can start empty but is only ever set to an option).
 */
export function useControllableState<State, Next extends State = State>(
  value: State | undefined,
  defaultValue: State,
  onChange: ((next: Next) => void) | undefined,
): readonly [State, (next: Next) => void] {
  const [ownValue, setOwnValue] = useState<State>(defaultValue);
  const isControlled = value !== undefined;
  const setValue = useCallback(
    (next: Next): void => {
      if (!isControlled) {
        setOwnValue(next);
      }
      onChange?.(next);
    },
    [isControlled, onChange],
  );
  return [isControlled ? value : ownValue, setValue];
}
