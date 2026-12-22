import type { ReactElement } from 'react';

/** Shown while a page waits on the Worker for more than a moment. */
export function PendingPage(): ReactElement {
  return (
    <p role="status" className="app-pending">
      Loading…
    </p>
  );
}
