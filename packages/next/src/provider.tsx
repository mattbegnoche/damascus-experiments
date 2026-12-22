import type { ReactNode } from 'react';
import { devLogger } from './dev';
import type { DamascusOptions } from './options';
import { resolveNextOptions } from './options';
import { DamascusRuntime } from './runtime';

export interface DamascusProviderProps extends DamascusOptions {
  readonly children?: ReactNode;
}

/**
 * Goes in the root layout. Starts the browser runtime, which counts exposures
 * and the site's goals on every page. The site key and Worker URL default to
 * DAMASCUS_SITE_KEY and DAMASCUS_URL.
 */
export function DamascusProvider({ children, ...options }: DamascusProviderProps): ReactNode {
  const resolved = resolveNextOptions(options, devLogger());
  return (
    <>
      {children}
      {resolved && <DamascusRuntime site={resolved.site} endpoint={resolved.endpoint} />}
    </>
  );
}
