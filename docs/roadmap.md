# Roadmap

Damascus is built in phases. A phase is done when its tests pass in CI, it works on a real site, and its docs exist. Nothing moves on half-finished.

## Milestones

- **M1: first test live on your own site.** Done. An A/A test runs on a real Astro site, set up with the [self-hosting guide](self-hosting.md).
- **M2: open-source 1.0.** The free version is complete, including the app and the Webflow script, and published to npm.
- **M3: Damascus Cloud beta.** A hosted, paid version for teams that would rather not run their own Worker.

## Phases

| Phase | Status |
| --- | --- |
| 0. Spike: prove there's no flicker | Done for Astro and Next.js |
| 1. Core library: assignment, targeting rules, schemas, statistics | Done |
| 2. Edge Worker: `/config`, `/e` and `/api`, with D1, KV and Analytics Engine | Done |
| 3. Webflow head script | Next |
| 4. App: a web app first; the Mac app's place is open | In progress |
| 5. Astro and Next.js SDKs | Partly done |
| 6. Conversion and targeting editors, reach estimates, saved segments | Planned |
| 7. MCP server for AI agents | Planned |
| 8. Integrations: GA4, Plausible, Slack, webhooks, a Webflow app | Planned |
| 9. Health checks and problem states | Planned |
| 10. Deeper results: value ranges, multivariate tests, declare and ship | Planned |
| 11. Completed tests, findings and drafts | Planned |
| 12. Notifications | Planned |
| 13. Self-hosted upgrades: version checks, Worker updates, migrations | Planned |
| 14. Webflow Designer panel | Planned |
| 15. Open-source launch: docs site, examples, signed app | Planned |
| 16–18. Damascus Cloud, its web app and a client portal | Planned |
| 19. Reports and polish | Planned |
| 20. Windows and Linux | Planned |

Notes on the phases in progress:

- **Phase 0.** The end-to-end tests check, in Chromium and WebKit, that the server's HTML holds only one variant and that the page has no layout shift. The Webflow head script gets the same check in phase 3.
- **Phase 3.** It builds on `@damascus/browser`, which already reports exposures, tracks all six goal types and handles consent.
- **Phase 4.** The web app signs in with the Worker's API token. It creates tests and the goals they count, launches, pauses and ends them, and shows their results and findings. Editing a saved test and adding sites come next; until then you do those with the API, using the curl commands in the [self-hosting guide](self-hosting.md).
- **Phase 5.** `@damascus/astro` and `@damascus/next` work on pages rendered on demand. Still to come: prebuilt variants for static pages, `@damascus/react`, the Astro dev toolbar and a debug overlay.

## Decisions so far

These choices change or settle parts of the original plan.

- **Astro and Next.js before Webflow.** The plan had the Webflow head script come first. The first site to run Damascus is built with Astro, and rendering the variant on the server is the most direct way to prove there's no flicker. Webflow is next.
- **Exposures are counted in the browser on every platform.** The plan had Next.js log them on the server, in `after()`. Counting in the browser means only real page views count (Next.js prefetches don't), bots that don't run JavaScript are left out, consent is handled in one place, and the same code serves every platform.
- **Events are sent with `fetch(…, { keepalive: true })`, not `sendBeacon`.** Both outlive the page. But a beacon is a no-cors request, and from a site with a strict `Referrer-Policy` it carries `Origin: null`. The Worker rejects that, because it accepts events only from the site's own domain.
- **`useVariant` reads the nearest `<Experiment>`.** The plan had `<DamascusProvider>` in the layout hand variants to client components. Next.js doesn't render layouts again on client-side navigation, so those variants would go stale.
- **Consent is decided on the site's server.** It reads the visitor's country, the `dx_consent` cookie and Global Privacy Control. A visitor without consent gets no `dx_vid` cookie, and the browser script sends nothing without that cookie, so one decision covers both.
- **Statistics fit in 10 ms of CPU.** Chance to beat the control and chance to be best are worked out by numerical integration, not Monte Carlo sampling, so results stay within the free Workers plan's CPU limit.
- **A/B tests on pages rendered on demand, for now.** Prebuilt variants for static pages, split URL tests and multivariate tests come later. The plan allows for this order when time is short.
- **A web app before the Mac app.** The Worker serves a Vite and React app from your own account, on the same origin as the API, so there's nothing to install and no CORS to set up. Signing in swaps the API token for a session cookie. Whether the Mac app is still part of 1.0 is open.
- **Wrangler for deploys**, as planned, rather than Cloudflare's newer `cf` CLI. The first `wrangler deploy` creates the D1 database and the KV namespace.
