import type { ReactElement } from 'react';

/** Brand icons board: Conversions, targeting and experiment types. */
export const EXPERIMENT_GLYPHS = {
  /* Conversions */
  // Click
  click: (
    <>
      <path d="M5 3.2l7.6 3.6-3.4 1.1-1.2 3.5z" />
      <path d="M9.4 9.2l3.1 3.1" />
      <path d="M2.5 2.5l1 1M1.8 5.6h1.4M5.6 1.8v1.4" />
    </>
  ),
  // Form submit
  form: (
    <>
      <rect x="3" y="2" width="10" height="12" rx="1.6" />
      <path d="M5.5 5.3h5M5.5 7.8h5M5.5 10.3h3" />
    </>
  ),
  // Page view
  eye: (
    <>
      <path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8z" />
      <circle cx="8" cy="8" r="2" />
    </>
  ),
  // Scroll depth
  mouse: (
    <>
      <rect x="4.5" y="1.5" width="7" height="13" rx="3.5" />
      <path d="M8 4v2.5" />
    </>
  ),
  // Time on page
  clock: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.6V8l2.4 1.5" />
    </>
  ),
  // Programmatic
  code: <path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5" />,
  /* Targeting */
  // Rule
  filter: <path d="M2.5 3h11l-4.3 5.2V13l-2.4-1.2V8.2z" />,
  // Visitor type
  people: (
    <>
      <circle cx="6" cy="6" r="2.3" />
      <path d="M2 13c.5-2.2 2-3.3 4-3.3s3.5 1.1 4 3.3" />
      <circle cx="11.2" cy="6.5" r="1.8" />
      <path d="M11 9.8c1.6.1 2.6 1.1 3 2.8" />
    </>
  ),
  // Screen size
  laptop: (
    <>
      <rect x="3.5" y="3" width="9" height="7" rx="1.2" />
      <path d="M1.5 13h13" />
    </>
  ),
  // Load segment
  library: <path d="M3 2.5v11M6 2.5v11M9 3.2l3.3 10" />,
  // Save segment
  save: (
    <>
      <path d="M3 2.5h7.8l2.2 2.2v8.8H3z" />
      <path d="M5.5 2.5v3h4.5v-3M5.5 13.5V9.5h5v4" />
    </>
  ),
  // Pick on page
  pick: (
    <>
      <path d="M2.5 6V3.5a1 1 0 0 1 1-1H6M10 2.5h2.5a1 1 0 0 1 1 1V6M13.5 10v2.5a1 1 0 0 1-1 1H10M6 13.5H3.5a1 1 0 0 1-1-1V10" />
      <circle cx="8" cy="8" r="1.6" />
    </>
  ),
  // Variant
  tag: (
    <>
      <path d="M2.5 3.5v4.2l6.2 6.2a1 1 0 0 0 1.4 0l3.8-3.8a1 1 0 0 0 0-1.4L7.7 2.5H3.5a1 1 0 0 0-1 1z" />
      <circle cx="5.5" cy="5.5" r="0.9" />
    </>
  ),
  // Day & time
  calendar: (
    <>
      <rect x="2.5" y="3.5" width="11" height="10" rx="1.8" />
      <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" />
    </>
  ),
  /* Experiment types */
  // A/B
  ab: (
    <>
      <rect x="2" y="3" width="5" height="10" rx="1.5" />
      <rect x="9" y="3" width="5" height="10" rx="1.5" />
    </>
  ),
  // Split URL
  split: <path d="M2 8h4l3-4h5M9 12h5M6 8l3 4M12 2l2 2-2 2M12 10l2 2-2 2" />,
  // Multivariate
  mvt: (
    <>
      <rect x="2" y="2" width="5" height="5" rx="1.2" />
      <rect x="9" y="2" width="5" height="5" rx="1.2" />
      <rect x="2" y="9" width="5" height="5" rx="1.2" />
      <path d="M9.5 11.5h4M11.5 9.5v4" />
    </>
  ),
} satisfies Record<string, ReactElement>;
