/** Where a visitor is, as far as the host knows. */
export interface Geo {
  readonly country?: string;
  readonly region?: string;
  readonly timezone?: string;
}

const COUNTRY_PATTERN = /^[A-Z]{2}$/;
/** Placeholder codes: unknown, Tor, anonymous proxy, satellite, other. */
const UNKNOWN_COUNTRIES: ReadonlySet<string> = new Set(['XX', 'T1', 'A1', 'A2', 'O1']);
const MAX_FIELD_LENGTH = 64;

export function normalizeCountry(value: string | null | undefined): string | undefined {
  const code = value?.trim().toUpperCase();
  return code && COUNTRY_PATTERN.test(code) && !UNKNOWN_COUNTRIES.has(code) ? code : undefined;
}

function clean(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed && trimmed.length <= MAX_FIELD_LENGTH ? trimmed : undefined;
}

function compact(geo: Geo): Geo {
  return Object.fromEntries(Object.entries(geo).filter(([, value]) => value !== undefined));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Netlify's `x-nf-geo` header: base64-encoded UTF-8 JSON. */
function netlifyGeo(header: string | null): Geo {
  if (!header) {
    return {};
  }
  try {
    const bytes = Uint8Array.from(atob(header), (character) => character.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!isRecord(parsed)) {
      return {};
    }
    return compact({
      country: normalizeCountry(clean(isRecord(parsed.country) ? parsed.country.code : undefined)),
      region: clean(isRecord(parsed.subdivision) ? parsed.subdivision.code : undefined),
      timezone: clean(parsed.timezone),
    });
  } catch {
    return {};
  }
}

/** Geo data from Cloudflare, Vercel or Netlify request headers. */
export function geoFromHeaders(headers: Headers): Geo {
  const netlify = netlifyGeo(headers.get('x-nf-geo'));
  return compact({
    country:
      normalizeCountry(headers.get('cf-ipcountry') ?? headers.get('x-vercel-ip-country')) ??
      netlify.country,
    region:
      clean(headers.get('cf-region-code') ?? headers.get('x-vercel-ip-country-region')) ??
      netlify.region,
    timezone:
      clean(headers.get('cf-timezone') ?? headers.get('x-vercel-ip-timezone')) ?? netlify.timezone,
  });
}

/** Geo data a framework adapter provides (such as Netlify's context.geo) wins over headers. */
export function mergeGeo(fromHeaders: Geo, fromAdapter: Geo | undefined): Geo {
  if (!fromAdapter) {
    return fromHeaders;
  }
  return compact({
    country: normalizeCountry(fromAdapter.country) ?? fromHeaders.country,
    region: clean(fromAdapter.region) ?? fromHeaders.region,
    timezone: clean(fromAdapter.timezone) ?? fromHeaders.timezone,
  });
}
