# Damascus Experiments

Flicker-free A/B testing for Webflow, Astro and Next.js marketing sites, running in your own Cloudflare account.

> **Status: early.** The Cloudflare Worker, the Astro integration and the Next.js SDK work, and end-to-end tests cover them in Chromium and WebKit. The Worker serves a web app for creating and editing tests and reading their results; you still add sites with the API, and nothing is on npm yet. Webflow support is next. See the [roadmap](docs/roadmap.md).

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
Webflow, Astro or Next.js site ──▶ Damascus Worker (in your Cloudflare) ◀── Web app, AI agents
        picks the variant            test settings, results, MCP            create tests, read results
```

Every part uses the same core rules, so a visitor gets the same variant at the edge, on the server and in the browser.

## Try it locally

You need Node.js 22.23.4 or later and pnpm 11 (`corepack enable` sets it up).

```sh
pnpm install
printf 'API_TOKEN=%s\n' "$(openssl rand -base64 32)" > packages/edge/.dev.vars
pnpm --filter @damascus/edge db:migrate:local
pnpm --filter @damascus/edge dev    # the Worker, on http://127.0.0.1:8787
```

The Worker serves the web app too: open http://127.0.0.1:8787 and sign in with the token from `packages/edge/.dev.vars`. To work on the web app with instant reloads, also run `pnpm --filter @damascus/web dev` and open http://127.0.0.1:5173, which passes `/api` on to the Worker.

In a second terminal, create a demo site with a running test:

```sh
pnpm --filter @damascus/edge seed
```

It prints two lines, `DAMASCUS_SITE_KEY=…` and `DAMASCUS_URL=…`. Put them in `examples/astro-site/.env` and `examples/next-site/.env.local`, then start either example:

```sh
pnpm --filter @damascus/example-astro dev    # http://localhost:4321
pnpm --filter @damascus/example-next dev     # http://localhost:3000
```

Each visitor keeps their variant. To see the other headline, add `?dx_force=homepage-hero:b` (or `:a`) to the URL, or delete the `dx_vid` cookie. Add `?dx_debug=1` to see in the console what the browser script sends. Once the `.env` files exist, `pnpm dev` starts the Worker and both examples together.

To run the checks CI runs:

```sh
pnpm lint && pnpm typecheck && pnpm test
pnpm --filter @damascus/e2e exec playwright install chromium webkit    # once
pnpm e2e    # starts its own Worker, builds the web app and both examples, and tests them
```

## Run it on your site

[docs/self-hosting.md](docs/self-hosting.md) deploys the Worker to your Cloudflare account and adds a first test to an Astro or Next.js site.

## What's here

```
apps/
  web/        the web app the Worker serves: tests, conversions, results and findings (Vite and React)
packages/
  core/       variant assignment, targeting rules, schemas, statistics, and the server logic both SDKs share
  edge/       the Cloudflare Worker: test settings, event collection and the API (Hono, D1, KV)
  browser/    the script (about 3 KB gzipped) that reports exposures and conversions
  astro/      Astro integration, middleware and components
  next/       Next.js proxy, server components and useVariant
  ui/         React components and design tokens for the apps
examples/
  astro-site/ next-site/    demo sites, also used by the end-to-end tests
e2e/          Playwright tests that run both examples and the web app against a local Worker
docs/         self-hosting guide and roadmap
```

The Mac app, the Webflow script, the MCP server and the rest are coming; the [roadmap](docs/roadmap.md) lists them in order. Paid features will live in `ee/`.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

Everything in this repository is [MIT licensed](LICENSE), except the `ee/` directory, which holds paid features under a [separate commercial license](ee/LICENSE).
