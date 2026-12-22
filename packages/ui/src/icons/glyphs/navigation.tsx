import type { ReactElement } from 'react';

/** Brand icons board: Navigation, and controls and status. */
export const NAVIGATION_GLYPHS = {
  /* Navigation */
  // Experiments
  all: (
    <>
      <rect x="2" y="2" width="5" height="5" rx="1.5" />
      <rect x="9" y="2" width="5" height="5" rx="1.5" />
      <rect x="2" y="9" width="5" height="5" rx="1.5" />
      <rect x="9" y="9" width="5" height="5" rx="1.5" />
    </>
  ),
  // Running
  running: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M6.6 5.6v4.8l3.8-2.4z" />
    </>
  ),
  // Drafts
  drafts: (
    <>
      <path d="M4 2h5l3 3v9H4z" />
      <path d="M9 2v3h3" />
    </>
  ),
  // Completed
  completed: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M5.5 8.2l1.8 1.8 3.4-3.6" />
    </>
  ),
  // Conversions
  goals: (
    <>
      <circle cx="8" cy="8" r="6" />
      <circle cx="8" cy="8" r="3" />
      <circle cx="8" cy="8" r="0.6" />
    </>
  ),
  // Segments
  segment: (
    <>
      <circle cx="6" cy="6" r="3.5" />
      <circle cx="10" cy="10" r="3.5" />
    </>
  ),
  // Site
  sites: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M2 8h12M8 2c2.2 2 2.2 10 0 12M8 2c-2.2 2-2.2 10 0 12" />
    </>
  ),
  // Hosting
  hosting: <path d="M4.5 12.5h7a3 3 0 0 0 .3-6A4 4 0 0 0 4.3 7.6a2.5 2.5 0 0 0 .2 4.9z" />,
  // AI Agents
  sparkle: (
    <>
      <path d="M7 2.5C7.5 5.6 8.4 6.5 11.5 7 8.4 7.5 7.5 8.4 7 11.5 6.5 8.4 5.6 7.5 2.5 7 5.6 6.5 6.5 5.6 7 2.5z" />
      <path d="M12.3 10.4v3.6M10.5 12.2h3.6" />
    </>
  ),
  // Integrations
  plug: (
    <>
      <path d="M6 2.5v3M10 2.5v3" />
      <path d="M4.5 5.5h7v1.8a3.5 3.5 0 0 1-7 0z" />
      <path d="M8 10.8v2.7" />
    </>
  ),
  // Clients
  briefcase: (
    <>
      <rect x="2" y="5" width="12" height="8.5" rx="1.8" />
      <path d="M6 5V3.8a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V5M2 9h12" />
    </>
  ),
  // Billing
  card: (
    <>
      <rect x="2" y="3.5" width="12" height="9" rx="1.8" />
      <path d="M2 6.5h12M4.5 10h2.5" />
    </>
  ),
  // Settings
  sliders: (
    <>
      <path d="M2.5 4.5h6.5M12.5 4.5h1M2.5 11.5h1M7 11.5h6.5" />
      <circle cx="10.75" cy="4.5" r="1.75" />
      <circle cx="5.25" cy="11.5" r="1.75" />
    </>
  ),
  /* Controls and status */
  // Selected
  check: <path d="M3.5 8.5l3 3 6-7" />,
  // Passed
  checkcircle: (
    <>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M5.4 8.2l1.8 1.8 3.4-3.6" />
    </>
  ),
  // Warning
  warning: (
    <>
      <path d="M8 2.5l6 10.5H2z" />
      <path d="M8 6.6v3M8 11.4v.01" />
    </>
  ),
  // Info
  info: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 7.3v3.7M8 5v.01" />
    </>
  ),
  // Menu
  down: <path d="M4.5 6.5l3.5 3.5 3.5-3.5" />,
  // Pop-up
  updown: <path d="M5 6l3-3 3 3M5 10l3 3 3-3" />,
  // Back
  back: <path d="M10 3.5L5.5 8l4.5 4.5" />,
  // Next
  arrowright: <path d="M3 8h10M9 4l4 4-4 4" />,
} satisfies Record<string, ReactElement>;
