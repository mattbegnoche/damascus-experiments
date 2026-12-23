export type TrafficSource = 'paid' | 'email' | 'social' | 'search' | 'referral' | 'direct';

const PAID_PARAMS = ['gclid', 'gbraid', 'wbraid', 'msclkid', 'dclid'] as const;
const PAID_MEDIUMS: ReadonlySet<string> = new Set([
  'cpc',
  'ppc',
  'paid',
  'paidsearch',
  'paid_search',
  'paid-search',
  'paidsocial',
  'paid_social',
  'paid-social',
  'cpm',
  'cpv',
  'display',
  'banner',
  'retargeting',
]);
const EMAIL_MEDIUMS: ReadonlySet<string> = new Set(['email', 'e-mail', 'newsletter']);
const SOCIAL_MEDIUMS: ReadonlySet<string> = new Set([
  'social',
  'social-media',
  'social_media',
  'sm',
]);
const SEARCH_HOSTS =
  /(?:^|\.)(?:google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.[a-z.]+|baidu\.com|yandex\.[a-z.]+|ecosia\.org|search\.brave\.com|startpage\.com|kagi\.com|qwant\.com)$/;
const SOCIAL_HOSTS =
  /(?:^|\.)(?:facebook\.com|fb\.com|instagram\.com|t\.co|twitter\.com|x\.com|linkedin\.com|lnkd\.in|reddit\.com|pinterest\.[a-z.]+|youtube\.com|tiktok\.com|threads\.net|bsky\.app|mastodon\.social|news\.ycombinator\.com)$/;

function bareHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

function referrerHost(referrer: string | undefined): string | null {
  if (!referrer) {
    return null;
  }
  try {
    return bareHost(new URL(referrer).hostname);
  } catch {
    return null;
  }
}

/**
 * Where this page view came from. A referrer from the same site means the
 * visitor is browsing, so the original source is unknown here.
 */
export function trafficSource(url: URL, referrer: string | undefined): TrafficSource | undefined {
  const medium = url.searchParams.get('utm_medium')?.toLowerCase();
  if (
    PAID_PARAMS.some((param) => url.searchParams.has(param)) ||
    (medium && PAID_MEDIUMS.has(medium))
  ) {
    return 'paid';
  }
  if (medium && EMAIL_MEDIUMS.has(medium)) {
    return 'email';
  }
  if (medium && SOCIAL_MEDIUMS.has(medium)) {
    return 'social';
  }
  const host = referrerHost(referrer);
  if (!host) {
    return 'direct';
  }
  if (host === bareHost(url.hostname)) {
    return undefined;
  }
  if (SEARCH_HOSTS.test(host)) {
    return 'search';
  }
  return SOCIAL_HOSTS.test(host) ? 'social' : 'referral';
}
