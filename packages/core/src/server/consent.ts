import type { SiteSettings } from '../schema/site';

/**
 * Where "eu" mode asks for consent: the EU and its outermost regions, the EEA,
 * the UK, Switzerland and the Crown Dependencies, plus "EU", which some geo
 * databases return for European addresses they can't place.
 */
const CONSENT_COUNTRIES: ReadonlySet<string> = new Set([
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
  'AX',
  'GF',
  'GP',
  'MQ',
  'RE',
  'YT',
  'MF',
  'IS',
  'LI',
  'NO',
  'GB',
  'GG',
  'JE',
  'IM',
  'GI',
  'CH',
  'EU',
]);

export type ConsentReason = 'not_required' | 'accepted' | 'declined' | 'gpc' | 'required';

export interface ConsentDecision {
  readonly allowed: boolean;
  readonly reason: ConsentReason;
}

export interface ConsentInput {
  readonly settings: SiteSettings;
  /** ISO country code, or null when the host gave none. */
  readonly country: string | null | undefined;
  /**
   * `astro dev` or `next dev`, where an unknown country doesn't block testing.
   * Anywhere else it does: a host without geo headers can't tell an EU visitor
   * from anyone else, and behind a proxy the app may see any hostname.
   */
  readonly isDev: boolean;
  /** The `dx_consent` cookie: "1" accepted, "0" declined. */
  readonly cookie: string | undefined;
  /** The visitor's browser sent `Sec-GPC: 1`. */
  readonly gpc: boolean;
}

function isConsentRequired({ settings, country, isDev }: ConsentInput): boolean {
  if (settings.consent === 'none') {
    return false;
  }
  if (settings.consent === 'all') {
    return true;
  }
  return country ? CONSENT_COUNTRIES.has(country) : !isDev;
}

/**
 * Whether this visitor may join tests (Plan 09). Without consent Damascus
 * shows control, sets no cookie and counts nothing.
 */
export function decideConsent(input: ConsentInput): ConsentDecision {
  if (input.settings.gpc && input.gpc) {
    return { allowed: false, reason: 'gpc' };
  }
  if (input.cookie === '0') {
    return { allowed: false, reason: 'declined' };
  }
  if (input.cookie === '1') {
    return { allowed: true, reason: 'accepted' };
  }
  return isConsentRequired(input)
    ? { allowed: false, reason: 'required' }
    : { allowed: true, reason: 'not_required' };
}
