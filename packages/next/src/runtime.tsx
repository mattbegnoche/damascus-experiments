'use client';

import type { InitOptions } from '@damascus/browser';
import { init, scan } from '@damascus/browser';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/**
 * Starts the browser runtime, which counts the first page once the site's
 * goals load, then counts each page the router shows after it.
 */
export function DamascusRuntime({ site, endpoint }: InitOptions): null {
  const pathname = usePathname();
  const counted = useRef<string | null>(null);
  useEffect(() => {
    if (counted.current === null) {
      init({ site, endpoint });
    } else if (counted.current !== pathname) {
      scan();
    }
    counted.current = pathname;
  }, [site, endpoint, pathname]);
  return null;
}
