import type { ReactElement } from 'react';

/** Brand icons board: Hosting and data, and agents and integrations. */
export const PLATFORM_GLYPHS = {
  /* Hosting and data */
  // Server
  server: (
    <>
      <rect x="2.5" y="2.5" width="11" height="4.5" rx="1.5" />
      <rect x="2.5" y="9" width="11" height="4.5" rx="1.5" />
      <path d="M5 4.75h.01M5 11.25h.01" />
    </>
  ),
  // Docker
  box: (
    <>
      <path d="M2.5 5L8 2.5 13.5 5v6L8 13.5 2.5 11z" />
      <path d="M2.5 5L8 7.5 13.5 5M8 7.5v6" />
    </>
  ),
  // Usage
  gauge: (
    <>
      <path d="M2.6 11.5a5.4 5.4 0 1 1 10.8 0" />
      <path d="M8 11.5l2.7-3.3M2.5 13.5h11" />
    </>
  ),
  // Analytics
  chart: (
    <>
      <rect x="2.8" y="8" width="2.4" height="5.5" rx="0.8" />
      <rect x="6.8" y="2.5" width="2.4" height="11" rx="0.8" />
      <rect x="10.8" y="5.5" width="2.4" height="8" rx="0.8" />
    </>
  ),
  // Activity
  activity: <path d="M1.8 8.5h2.6l1.8-4 3.2 7.5 1.8-3.5h3" />,
  // Workspace
  layers: (
    <>
      <path d="M8 2.5l6 3-6 3-6-3z" />
      <path d="M2 8.5l6 3 6-3M2 11.5l6 3 6-3" />
    </>
  ),
  // Edge
  bolt: <path d="M9 1.8L3.6 9h4l-1 5.2L12.4 7h-4z" />,
  // Deploy
  upload: <path d="M8 10.5v-8M5 5.5l3-3 3 3M3 13.5h10" />,
  /* Agents and integrations */
  // Terminal
  terminal: (
    <>
      <rect x="2" y="3" width="12" height="10" rx="2" />
      <path d="M5 6.5l2 1.5-2 1.5M8.6 10h2.6" />
    </>
  ),
  // MCP tools
  nodes: (
    <>
      <circle cx="8" cy="3.8" r="1.8" />
      <circle cx="3.8" cy="11.8" r="1.8" />
      <circle cx="12.2" cy="11.8" r="1.8" />
      <path d="M7.1 5.4L4.7 10.2M8.9 5.4l2.4 4.8M5.6 11.8h4.8" />
    </>
  ),
  // Token
  key: (
    <>
      <circle cx="5.3" cy="10.7" r="2.8" />
      <path d="M7.3 8.7L13 3M10.8 5.2l1.6 1.6M9.4 6.6l1.1 1.1" />
    </>
  ),
  // Permissions
  shield: <path d="M8 2l5 2v4c0 3-2.2 5.1-5 6-2.8-.9-5-3-5-6V4z" />,
  // Approved
  shieldcheck: (
    <>
      <path d="M8 2l5 2v4c0 3-2.2 5.1-5 6-2.8-.9-5-3-5-6V4z" />
      <path d="M5.8 8.1l1.6 1.6 2.9-3.1" />
    </>
  ),
  // Locked
  lock: (
    <>
      <rect x="3" y="7" width="10" height="7" rx="1.8" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </>
  ),
  // Alerts
  bell: (
    <>
      <path d="M4 11.2V7.4a4 4 0 0 1 8 0v3.8l1.2 1.3H2.8z" />
      <path d="M6.6 14.1a1.5 1.5 0 0 0 2.8 0" />
    </>
  ),
  // Messages
  chat: (
    <path d="M2.5 4A1.5 1.5 0 0 1 4 2.5h8A1.5 1.5 0 0 1 13.5 4v6a1.5 1.5 0 0 1-1.5 1.5H7.2L4 14v-2.5A1.5 1.5 0 0 1 2.5 10z" />
  ),
  // Debug
  bug: (
    <>
      <path d="M6 5a2 2 0 0 1 4 0" />
      <rect x="4.5" y="5" width="7" height="8.5" rx="3.5" />
      <path d="M8 7v6.5M2.5 9h2M11.5 9h2M3 5.6l1.6 1.1M13 5.6l-1.6 1.1M3 13l1.7-1M13 13l-1.7-1" />
    </>
  ),
  // Preview
  eyecode: (
    <>
      <path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8z" />
      <path d="M7 6.6L5.8 8 7 9.4M9 6.6l1.2 1.4L9 9.4" />
    </>
  ),
  // QA
  flask: (
    <>
      <path d="M6 2.5h4M6.6 2.5v4L3 12.4a.8.8 0 0 0 .7 1.1h8.6a.8.8 0 0 0 .7-1.1L9.4 6.5v-4" />
      <path d="M4.6 9.8h6.8" />
    </>
  ),
  // Menu bar
  menubar: (
    <>
      <rect x="1.5" y="2.5" width="13" height="3" rx="1" />
      <rect x="7.5" y="7.5" width="6.5" height="6" rx="1.4" />
      <path d="M9.5 9.8h2.5M9.5 11.6h1.6" />
    </>
  ),
} satisfies Record<string, ReactElement>;
