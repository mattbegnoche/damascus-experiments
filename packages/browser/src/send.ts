import type { ConversionEvent, ExposureEvent } from '@damascus/core';
import { MAX_EVENT_PATH_LENGTH, MAX_EVENTS } from '@damascus/core';
import { report } from './debug';

export type BrowserEvent = ExposureEvent | ConversionEvent;

/** Events wait this long for company, unless the page is hidden first. */
const FLUSH_DELAY_MS = 1_000;

export interface Sender {
  readonly add: (event: BrowserEvent) => void;
  readonly flush: () => void;
  readonly clear: () => void;
}

/**
 * Batches events into `POST /e` requests of up to 25, sent as text/plain JSON
 * with fetch keepalive, which outlives the page. Not sendBeacon: a beacon is a
 * no-cors request, and from sites with a strict Referrer-Policy it carries
 * `Origin: null`, which the Worker rejects.
 */
export function createSender(endpoint: string, site: string, vid: string): Sender {
  let queue: readonly BrowserEvent[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = (): void => {
    clearTimeout(timer);
    timer = undefined;
    while (queue.length > 0) {
      const events = queue.slice(0, MAX_EVENTS);
      queue = queue.slice(MAX_EVENTS);
      const path = location.pathname.slice(0, MAX_EVENT_PATH_LENGTH);
      const body = JSON.stringify({ s: site, v: vid, e: events, u: path });
      report('sent', events);
      fetch(`${endpoint}/e`, { method: 'POST', body, keepalive: true }).catch((error: unknown) =>
        report('send failed', error),
      );
    }
  };

  return {
    add: (event) => {
      queue = [...queue, event];
      if (queue.length >= MAX_EVENTS) {
        flush();
      } else {
        timer ??= setTimeout(flush, FLUSH_DELAY_MS);
      }
    },
    flush,
    clear: () => {
      clearTimeout(timer);
      timer = undefined;
      queue = [];
    },
  };
}
