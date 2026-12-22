import type { Session } from './auth/session';

export interface AppEnv {
  Bindings: Env;
  Variables: {
    /** The browser session behind an /api request; null when it came with the API token. */
    session: Session | null;
  };
}
