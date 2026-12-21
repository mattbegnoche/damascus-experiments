import type { Device } from '../schema/common';

export interface UserAgentInfo {
  readonly device: Device;
  readonly browser: string;
  readonly os: string;
}

const TABLET = /iPad|Tablet|PlayBook|Silk|Kindle/i;
const ANDROID_TABLET = /Android(?!.*Mobile)/i;
const MOBILE = /Mobi|iPhone|iPod|Android|Windows Phone|BlackBerry|Opera Mini/i;

/** Checked in order: several browsers also name the ones they are built on. */
const BROWSERS: ReadonlyArray<readonly [string, RegExp]> = [
  ['edge', /Edg(?:e|A|iOS)?\//],
  ['opera', /OPR\/|Opera|OPiOS/],
  ['samsung', /SamsungBrowser\//],
  ['firefox', /Firefox\/|FxiOS\//],
  ['chrome', /Chrome\/|CriOS\/|Chromium\//],
  ['safari', /Safari\//],
];

const SYSTEMS: ReadonlyArray<readonly [string, RegExp]> = [
  ['ios', /iPhone|iPad|iPod/],
  ['android', /Android/],
  ['chromeos', /CrOS/],
  ['windows', /Windows/],
  ['macos', /Macintosh|Mac OS X/],
  ['linux', /Linux|X11/],
];

function firstMatch(table: ReadonlyArray<readonly [string, RegExp]>, ua: string): string {
  return table.find(([, pattern]) => pattern.test(ua))?.[0] ?? 'other';
}

function deviceOf(ua: string, mobileHint: string | null | undefined): Device {
  if (mobileHint === '?1') {
    return 'mobile';
  }
  if (TABLET.test(ua) || ANDROID_TABLET.test(ua)) {
    return 'tablet';
  }
  return MOBILE.test(ua) ? 'mobile' : 'desktop';
}

/**
 * Device, browser and OS for targeting rules. iPads that ask for desktop sites
 * send a Mac user agent, so they count as desktop.
 */
export function parseUserAgent(
  userAgent: string | null | undefined,
  mobileHint?: string | null,
): UserAgentInfo {
  const ua = userAgent ?? '';
  return {
    device: deviceOf(ua, mobileHint),
    browser: firstMatch(BROWSERS, ua),
    os: firstMatch(SYSTEMS, ua),
  };
}
