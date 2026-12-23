import type { RuleContext } from '../rules';
import type { Geo } from './geo';
import { trafficSource } from './traffic-source';
import { parseUserAgent } from './user-agent';

export interface RequestContextInput {
  readonly url: URL;
  readonly headers: Headers;
  readonly geo: Geo;
  readonly now: Date;
  /** The request already carried a visitor ID. */
  readonly isReturning: boolean;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const LANGUAGE_PATTERN = /^[a-z]{2,3}$/;
const MAX_REFERRER_LENGTH = 2_048;
const MAX_CACHED_FORMATTERS = 100;
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const cached = formatters.get(timeZone);
  if (cached) {
    return cached;
  }
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    hourCycle: 'h23',
    weekday: 'short',
  });
  if (formatters.size >= MAX_CACHED_FORMATTERS) {
    formatters.clear();
  }
  formatters.set(timeZone, formatter);
  return formatter;
}

/** Hour (0–23) and weekday (0 = Sunday) in the visitor's time zone, or in UTC. */
function localTime(now: Date, timeZone: string | undefined): { hour: number; weekday: number } {
  if (timeZone) {
    try {
      const parts = formatterFor(timeZone).formatToParts(now);
      const hour = Number(parts.find((part) => part.type === 'hour')?.value);
      const weekday = WEEKDAYS.findIndex(
        (day) => day === parts.find((part) => part.type === 'weekday')?.value,
      );
      if (Number.isInteger(hour) && weekday >= 0) {
        return { hour: hour % 24, weekday };
      }
    } catch {
      // An unknown time zone falls back to UTC.
    }
  }
  return { hour: now.getUTCHours(), weekday: now.getUTCDay() };
}

function primaryLanguage(header: string | null): string | undefined {
  const tag = header?.split(',')[0]?.split(';')[0]?.trim().split('-')[0]?.toLowerCase();
  return tag && LANGUAGE_PATTERN.test(tag) ? tag : undefined;
}

function compact(context: RuleContext): RuleContext {
  return Object.fromEntries(Object.entries(context).filter(([, value]) => value !== undefined));
}

/** What the targeting rules know about a visitor, from the request alone. */
export function requestContext(input: RequestContextInput): RuleContext {
  const { url, headers, geo } = input;
  const query = Object.fromEntries(url.searchParams);
  const referrer = headers.get('referer')?.slice(0, MAX_REFERRER_LENGTH) || undefined;
  const agent = parseUserAgent(headers.get('user-agent'), headers.get('sec-ch-ua-mobile'));
  const { hour, weekday } = localTime(input.now, geo.timezone);
  return compact({
    url: url.href,
    path: url.pathname,
    query,
    referrer,
    traffic_source: trafficSource(url, referrer),
    utm_source: query.utm_source,
    utm_medium: query.utm_medium,
    utm_campaign: query.utm_campaign,
    utm_content: query.utm_content,
    utm_term: query.utm_term,
    gclid: query.gclid,
    device: agent.device,
    browser: agent.browser,
    os: agent.os,
    language: primaryLanguage(headers.get('accept-language')),
    country: geo.country,
    region: geo.region,
    hour,
    weekday,
    visitor_type: input.isReturning ? 'returning' : 'new',
  });
}
