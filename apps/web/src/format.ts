/** The app's copy is English, so numbers and dates use American English conventions. */
const LOCALE = 'en-US';
const MISSING = '—';
const MINUS = '−';
const DAY_MS = 24 * 60 * 60 * 1000;
/** Uplift shows one decimal of a percent: thousandths of the rate. */
const UPLIFT_PRECISION = 1000;

const countFormat = new Intl.NumberFormat(LOCALE);
const rateFormat = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const oneDecimalPercent = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const shareFormat = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const wholePercent = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 });
const dayFormat = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric' });
const dayYearFormat = new Intl.DateTimeFormat(LOCALE, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/** Text ending in a full stop, unless it already ends a sentence: for messages from the Worker. */
export function asSentence(text: string): string {
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

/** A conversion rate, such as 4.09%. */
export function formatRate(rate: number | null): string {
  return rate === null ? MISSING : rateFormat.format(rate);
}

/** A chance to beat control or to be best, such as 98.7%. */
export function formatChance(chance: number | null): string {
  return chance === null ? MISSING : oneDecimalPercent.format(chance);
}

/** A threshold or rough share, such as 95%. */
export function formatWholePercent(share: number): string {
  return wholePercent.format(share);
}

/** A share of visitors as a bare percent, such as 50.07, for "50.07 / 49.93". */
export function formatShare(share: number): string {
  return shareFormat.format(share * 100);
}

function roundUplift(uplift: number): number {
  return Math.round(uplift * UPLIFT_PRECISION) / UPLIFT_PRECISION;
}

/** Whether an uplift shows as a rise (1), a drop (−1) or no change (0), at the precision it shows. */
export function upliftDirection(uplift: number): -1 | 0 | 1 {
  const rounded = roundUplift(uplift);
  if (rounded > 0) {
    return 1;
  }
  return rounded < 0 ? -1 : 0;
}

/** How big an uplift is, without its sign, such as 19.4%. */
export function formatUpliftSize(uplift: number): string {
  return oneDecimalPercent.format(Math.abs(roundUplift(uplift)));
}

/** A relative uplift with its sign, such as +19.4% or −2.1%. */
export function formatUplift(uplift: number | null): string {
  if (uplift === null) {
    return MISSING;
  }
  const size = formatUpliftSize(uplift);
  const direction = upliftDirection(uplift);
  if (direction > 0) {
    return `+${size}`;
  }
  return direction < 0 ? `${MINUS}${size}` : size;
}

/** A count of visitors or conversions, such as 9,214. */
export function formatCount(count: number): string {
  return countFormat.format(count);
}

/** Whole days, such as 14 days, or "Under a day" when there are none. */
export function formatDays(days: number): string {
  if (days < 1) {
    return 'Under a day';
  }
  return days === 1 ? '1 day' : `${formatCount(days)} days`;
}

/** A day in the reader's time zone, such as Dec 3; the year shows only when it isn't this one. */
export function formatDate(iso: string, now: number = Date.now()): string {
  const date = new Date(iso);
  const isThisYear = date.getFullYear() === new Date(now).getFullYear();
  return (isThisYear ? dayFormat : dayYearFormat).format(date);
}

/** Which day of the test it is, counting the day it started as day 1. */
export function testDay(startedAt: string, now: number = Date.now()): number {
  return Math.max(1, Math.floor((now - Date.parse(startedAt)) / DAY_MS) + 1);
}
