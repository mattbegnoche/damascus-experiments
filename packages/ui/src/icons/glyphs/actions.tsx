import type { ReactElement } from 'react';

/** Brand icons board: Actions and objects. */
export const ACTION_GLYPHS = {
  /* Actions */
  // Add
  plus: <path d="M8 3v10M3 8h10" />,
  // Search
  search: (
    <>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5l3 3" />
    </>
  ),
  // Launch
  play: <path d="M5 3.2v9.6L12.5 8z" />,
  // Pause
  pause: <path d="M6 4v8M10 4v8" />,
  // Stop
  stop: <rect x="4" y="4" width="8" height="8" rx="1.6" />,
  // Winner
  trophy: (
    <>
      <path d="M5 2.5h6v3.5a3 3 0 0 1-6 0z" />
      <path d="M5 3.8H3.2A2 2 0 0 0 5 6.6M11 3.8h1.8A2 2 0 0 1 11 6.6M8 9v2.4M5.5 13.5h5M6.5 11.5h3" />
    </>
  ),
  // Delete
  trash: <path d="M3 4.5h10M6.4 4.5V3h3.2v1.5M4.4 4.5l.6 8.5h6l.6-8.5" />,
  // Copy
  copy: (
    <>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.8" />
      <path d="M3.6 10.5h-.1a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v.1" />
    </>
  ),
  // Link
  link: (
    <>
      <path d="M6.9 9.1a2.6 2.6 0 0 0 3.7 0l2.1-2.1a2.6 2.6 0 0 0-3.7-3.7l-.8.8" />
      <path d="M9.1 6.9a2.6 2.6 0 0 0-3.7 0L3.3 9a2.6 2.6 0 0 0 3.7 3.7l.8-.8" />
    </>
  ),
  // Share
  share: (
    <>
      <path d="M8 2.5v7.5M5.2 5.2L8 2.5l2.8 2.7" />
      <path d="M5 7.5H4a1.5 1.5 0 0 0-1.5 1.5v3A1.5 1.5 0 0 0 4 13.5h8a1.5 1.5 0 0 0 1.5-1.5V9A1.5 1.5 0 0 0 12 7.5h-1" />
    </>
  ),
  // Export
  download: <path d="M8 2.5v8M5 7.5l3 3 3-3M3 13.5h10" />,
  // Open
  external: (
    <>
      <path d="M9 2.5h4.5V7M13.5 2.5L7.5 8.5" />
      <path d="M12 9.8V12a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 12V5.5A1.5 1.5 0 0 1 4 4h2.2" />
    </>
  ),
  // Re-check
  refresh: (
    <>
      <path d="M13 8a5 5 0 1 1-1.5-3.6" />
      <path d="M11.8 2v2.6H9.2" />
    </>
  ),
  // More
  more: (
    <>
      <circle cx="3.5" cy="8" r="1.05" fill="currentColor" stroke="none" />
      <circle cx="8" cy="8" r="1.05" fill="currentColor" stroke="none" />
      <circle cx="12.5" cy="8" r="1.05" fill="currentColor" stroke="none" />
    </>
  ),
  // Close
  x: <path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6" />,
  // Report
  doc: (
    <>
      <path d="M4 2h5l3 3v9H4z" />
      <path d="M9 2v3h3M6 8.5h4M6 11h4" />
    </>
  ),
  // Invoice
  receipt: (
    <>
      <path d="M4 2.5h8v11l-1.6-1-1.2 1-1.2-1-1.2 1-1.2-1L4 13.5z" />
      <path d="M6 5.5h4M6 8h4" />
    </>
  ),
  // Member
  user: (
    <>
      <circle cx="8" cy="5.5" r="2.7" />
      <path d="M3 13.5c.6-2.6 2.6-4 5-4s4.4 1.4 5 4" />
    </>
  ),
  // Folder
  folder: (
    <path d="M2 5a1.5 1.5 0 0 1 1.5-1.5h3l1.5 1.5h4.5A1.5 1.5 0 0 1 14 6.5v5A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5z" />
  ),
  // Inspector
  inspector: (
    <>
      <rect x="2" y="3" width="12" height="10" rx="2.5" />
      <path d="M10 3v10" />
    </>
  ),
} satisfies Record<string, ReactElement>;
