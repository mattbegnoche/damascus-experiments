# Damascus Experiments

Flicker-free A/B testing for Webflow, Astro and Next.js marketing sites, running in your own Cloudflare account.

> **Status: early.** Damascus is being designed and built in the open. There is nothing to install yet. Watch or star the repo to follow along.

## Why

Marketing sites need A/B tests that don't flicker, don't hurt page speed, and don't need an enterprise contract or a product-analytics suite. Damascus is built for that and nothing else.

- **No flicker by design.** The variant is picked before the first paint: at the edge, in middleware, or by a small script in the page's `<head>`.
- **Runs in your own Cloudflare.** One small Worker in your account serves test settings and collects results. Your data stays with you.
- **Fits how sites are built.** Attributes in Webflow, components in Astro and Next.js.
- **Agent-ready.** An MCP server so Claude, Cursor and other AI agents can set up, check and report on tests.
- **Built for agencies.** One app for many client sites, with reports a client can open.

Damascus won't do feature flags, heatmaps, session replay, surveys, personalization or product analytics. It tests marketing pages, and aims to do that well.

## How it fits together

```
Webflow, Astro or Next.js site ──▶ Damascus Worker (in your Cloudflare) ◀── Mac app, AI agents
        picks the variant            test settings, results, MCP            create tests, read results
```

Every part uses the same core rules, so a visitor gets the same variant at the edge, on the server and in the browser.

## Planned layout

One repository holds everything:

```
apps/
  desktop/       Mac app (Tauri 2 + React)
  cloud/         hosted dashboard
  docs/          documentation site
  webflow-app/   Webflow app
packages/
  core/          variant assignment, targeting rules, statistics
  edge/          the Cloudflare Worker
  tracker/       the script for Webflow sites
  astro/ next/ react/   framework SDKs
  mcp/           MCP tool definitions
  ui/            shared components and icons
  cli/           init, deploy, verify
ee/              paid features (separate license)
```

## Contributing

Contributions are welcome once there's code to work on. See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

Everything in this repository is [MIT licensed](LICENSE), except the `ee/` directory, which holds paid features under a [separate commercial license](ee/LICENSE).
