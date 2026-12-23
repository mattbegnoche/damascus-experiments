import type { InputHTMLAttributes, ReactElement, Ref } from 'react';
import { Icon } from '../icons/Icon';
import { cx } from '../internal/cx';

const SEARCH_ICON_SIZE = 14;

export interface SearchFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'children'> {
  /** Names the search, such as "Search experiments", since there is no visible label. */
  'aria-label': string;
  ref?: Ref<HTMLInputElement>;
}

/** The toolbar search box. `className` goes on the box; every other prop goes on the input. */
export function SearchField({
  className,
  placeholder = 'Search',
  ...rest
}: SearchFieldProps): ReactElement {
  return (
    <label className={cx('dx-search', className)}>
      <Icon name="search" size={SEARCH_ICON_SIZE} />
      <input {...rest} type="search" placeholder={placeholder} className="dx-search__input" />
    </label>
  );
}
