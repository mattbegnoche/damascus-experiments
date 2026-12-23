import { useQuery } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { healthQuery } from '../api/queries';

type TrackerState = 'checking' | 'up' | 'down';

const COPY: Readonly<Record<TrackerState, { readonly title: string; readonly detail: string }>> = {
  checking: { title: 'Checking the Worker', detail: 'Cloudflare' },
  up: { title: 'Worker online', detail: 'Cloudflare' },
  down: { title: 'Worker unreachable', detail: 'Checking again every minute' },
};

/** The sidebar's status card: whether the Worker that counts visitors answers, and its version. */
export function TrackerStatus(): ReactElement {
  const { data, isError } = useQuery(healthQuery);
  const state: TrackerState = isError ? 'down' : data === undefined ? 'checking' : 'up';
  const copy = COPY[state];
  const detail = state === 'up' && data ? `${copy.detail} · version ${data.version}` : copy.detail;

  return (
    <div className="app-tracker" data-state={state} role="status">
      <span className="app-tracker__title">
        <span className="app-tracker__dot" aria-hidden="true" />
        {copy.title}
      </span>
      <span className="app-tracker__detail">{detail}</span>
    </div>
  );
}
