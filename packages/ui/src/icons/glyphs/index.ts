import { ACTION_GLYPHS } from './actions';
import { EXPERIMENT_GLYPHS } from './experiments';
import { NAVIGATION_GLYPHS } from './navigation';
import { PLATFORM_GLYPHS } from './platform';

/** Every drawing on the Brand icons board, in board order. */
export const GLYPHS = {
  ...NAVIGATION_GLYPHS,
  ...EXPERIMENT_GLYPHS,
  ...PLATFORM_GLYPHS,
  ...ACTION_GLYPHS,
};

/** The name of an icon on the board. `cloud` is not one: draw it as `hosting`. */
export type IconName = keyof typeof GLYPHS;

/** Whether a value, such as a name read from data, names an icon on the board. */
export function isIconName(value: unknown): value is IconName {
  return typeof value === 'string' && Object.hasOwn(GLYPHS, value);
}

/** Every icon name, in board order. */
export const ICON_NAMES: readonly IconName[] = Object.keys(GLYPHS).filter(isIconName);
