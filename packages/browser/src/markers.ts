import type { ExposureEvent } from '@damascus/core';
import { KEY_PATTERN, VARIANT_KEY_PATTERN } from '@damascus/core';

/**
 * Exposures for the counted test markers on the page, as the SDKs render them:
 * `<div data-dx-exp data-dx-variant data-dx-period data-dx-count>`. Malformed
 * markers are skipped, since one bad event would void the whole batch.
 */
export function readExposures(root: ParentNode = document): ExposureEvent[] {
  return [...root.querySelectorAll<HTMLElement>('[data-dx-count]')].flatMap((marker) => {
    const { dxExp: k = '', dxVariant: b = '', dxPeriod } = marker.dataset;
    const p = Number(dxPeriod);
    const isValid =
      KEY_PATTERN.test(k) && VARIANT_KEY_PATTERN.test(b) && Number.isInteger(p) && p > 0;
    return isValid ? [{ t: 'x' as const, k, b, p }] : [];
  });
}
