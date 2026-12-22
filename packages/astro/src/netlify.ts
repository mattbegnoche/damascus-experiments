import type { Geo } from '@damascus/core/server';

interface NetlifyGeo {
  readonly country?: { readonly code?: string };
  readonly subdivision?: { readonly code?: string };
  readonly timezone?: string;
}

interface NetlifyLocals {
  readonly netlify?: { readonly context?: { readonly geo?: NetlifyGeo } };
}

/**
 * The visitor's location from @astrojs/netlify, which puts Netlify's request
 * context in `locals.netlify.context`. Core cleans the values before use.
 */
export function netlifyGeo(locals: object): Geo | undefined {
  const geo = (locals as NetlifyLocals).netlify?.context?.geo;
  if (!geo) {
    return undefined;
  }
  return { country: geo.country?.code, region: geo.subdivision?.code, timezone: geo.timezone };
}
