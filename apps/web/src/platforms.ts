/** The platforms a site can be built with, as people write them. */
const PLATFORM_LABELS: ReadonlyMap<string, string> = new Map([
  ['astro', 'Astro'],
  ['next', 'Next.js'],
  ['webflow', 'Webflow'],
  ['other', 'Other'],
]);

/** A site's platform by name; one this app doesn't know yet shows as the Worker sent it. */
export function platformLabel(platform: string): string {
  return PLATFORM_LABELS.get(platform) ?? platform;
}
