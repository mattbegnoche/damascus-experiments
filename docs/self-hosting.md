# Self-hosting Damascus

This guide puts the Damascus Worker in your own Cloudflare account and adds a first test to an Astro or Next.js site. It takes about fifteen minutes.

> **Early release.** The Worker, the Astro integration and the Next.js SDK work and are tested end to end. The Worker serves a web app where you create and launch tests and read their results, but you add sites with the API, using the curl commands below. The packages aren't on npm yet.

## What you need

- A Cloudflare account. The free Workers plan is enough to start: it allows 100,000 requests a day and 10 ms of CPU per request.
- Node.js 22.23.4 or later, and pnpm 11 (`corepack enable` sets it up).
- A site built with Astro 7 or Next.js 16, with at least one page rendered on demand.

## 1. Get the code

```sh
git clone https://github.com/mattbegnoche/damascus-experiments.git
cd damascus-experiments
pnpm install
```

## 2. Sign in to Cloudflare

```sh
pnpm --filter @damascus/edge exec wrangler login
```

This opens a browser so you can let Wrangler use your account. Run it yourself; it is interactive.

## 3. Deploy the Worker

The Worker's API needs a secret token, and Wrangler won't deploy a new Worker without it. Generate the token, deploy with it, then delete the file:

```sh
cd packages/edge
token=$(openssl rand -base64 32)
printf 'API_TOKEN=%s\n' "$token" > .env.deploy   # .env.* files are gitignored
pnpm run deploy --secrets-file .env.deploy
rm .env.deploy
echo "$token"   # keep this in your password manager: it's how you call the API
```

Use `pnpm run deploy`, not `pnpm deploy`, which is a different pnpm command. The deploy script builds the web app first, and the Worker serves it.

On this first deploy, Wrangler:

- creates the `damascus` D1 database and a KV namespace. Run from a terminal, it also writes their IDs into `wrangler.jsonc`; later deploys find both resources either way. Those IDs belong to your account, so commit them in your own fork but leave them out of pull requests to this repository.
- may ask you to choose a `workers.dev` subdomain, if your account doesn't have one yet.
- prints the Worker's URL, something like `https://damascus.your-subdomain.workers.dev`.

Results also go to Workers Analytics Engine, which needs no setup: the `damascus_events` dataset appears with the first event. It is optional; the Worker runs without it.

## 4. Create the database tables

```sh
pnpm run db:migrate
```

Run this again after each update that adds a migration.

## 5. Check it

```sh
export DAMASCUS_URL=https://damascus.your-subdomain.workers.dev
export TOKEN='the token from step 3'
curl "$DAMASCUS_URL/health"
```

Then open the Worker's URL in a browser and sign in with the token. The web app lists your sites once step 6 creates one. Signing in swaps the token for a session cookie that lasts seven days, so the browser doesn't keep the token.

To change the token later, run `pnpm exec wrangler secret put API_TOKEN` in `packages/edge`. That deploys a new version at once and signs out every browser. The token must be at least 32 characters long; if the secret is missing or shorter, the API answers 503.

## 6. Create a site, a goal and a test

Sites are created with the API. Once the site exists, you can do the rest in the web app: add a goal on the site's Conversions page, then create the test with New Experiment, which also shows the code to put on your page. Edit Test on the test's page changes it later: a running test takes any change, but a new split or primary goal starts its results over. The commands below do all of it with the API.

Every API response is JSON: `{ "ok": true, "data": … }`, or `{ "ok": false, "error": { "code", "message" } }`. These commands use `jq` to pick out IDs.

```sh
api() {
  curl -sS -X "$1" "$DAMASCUS_URL$2" \
    -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
    ${3:+--data "$3"}
}

WORKSPACE=$(api POST /api/workspaces '{"name":"My sites"}' | jq -r .data.id)

SITE=$(api POST /api/sites '{
  "workspaceId": "'"$WORKSPACE"'",
  "name": "Example",
  "domain": "example.com",
  "platform": "astro",
  "settings": { "consent": "eu", "gpc": true, "excludeBots": true }
}' | jq -r .data.id)
echo "$SITE"   # the site key: DAMASCUS_SITE_KEY

api POST "/api/sites/$SITE/goals" '{
  "key": "hero-cta", "name": "Hero button click", "type": "click", "settings": {}
}'

EXPERIMENT=$(api POST "/api/sites/$SITE/experiments" '{
  "key": "homepage-hero",
  "name": "Homepage hero",
  "page": { "match": "exact", "path": "/", "ignoreQuery": true },
  "variants": [
    { "key": "a", "name": "Control", "weight": 50 },
    { "key": "b", "name": "Shorter promise", "weight": 50 }
  ],
  "primaryGoal": "hero-cta"
}' | jq -r .data.id)
```

Events are accepted only from pages on the site's domain or its subdomains. A site with the domain `localhost` accepts any local origin, for development.

The test starts as a draft, and drafts show everyone the control. Add it to your site (step 7), check it with `?dx_force=homepage-hero:b`, then launch it:

```sh
api POST "/api/experiments/$EXPERIMENT/launch"
```

Other actions are `pause`, `resume`, `archive`, and `winner` with a body of `{"variant":"b"}`. A finished test with a winner shows the winner to everyone until you ship it in your markup.

### What you can set

- **Page** (`page`): `match` is `all`, `exact`, `starts_with`, `contains` or `ends_with`, compared with `path`. Set `ignoreQuery` to ignore the query string.
- **Variants**: keys are `a`, `b`, `c` and so on, and `a` is always the control. Weights are whole numbers that add up to 100.
- **Traffic** (`traffic`): the share of visitors in the test, from 0 to 100. Default 100.
- **Audience** (`audience`): rules on country, device, browser, language, referrer, UTM tags, new or returning visitors and more, all or any matching.
- **Goals** (`type`, with its `settings`): `click` (a `selector`, or `data-dx-goal="key"` on the element), `submit` (a form), `pageview`, `scroll` (`depth` 25, 50, 75, 90 or 100), `time` (`seconds` on the page, counted only while the tab is visible unless `activeOnly` is false) and `code` (`event`, sent by `convert('event')` in your own code). Most types take a `page` to limit them to some pages. Each goal counts `once` per visitor (the default) or `every` time.
- **Consent** (site `settings.consent`): `none`, `eu` (ask in the EU, the EEA, the UK and Switzerland), or `all`. For `eu`, the visitor's country comes from your host: Cloudflare's `cf-ipcountry` header, Vercel's `x-vercel-ip-country`, or Netlify's geo data. A host that gives no country can't tell an EU visitor from anyone else, so `eu` then asks everyone, except under `astro dev` and `next dev`. With `gpc`, a browser's Global Privacy Control signal counts as no.

## 7. Add Damascus to your site

### Astro

Build the package and install the tarball:

```sh
pnpm --filter @damascus/astro build
cd packages/astro && pnpm pack        # writes damascus-astro-0.1.0.tgz
cd /path/to/your-site && npm install /path/to/damascus-astro-0.1.0.tgz
```

Your site needs an adapter that renders pages on demand, such as `@astrojs/node`, `@astrojs/netlify` or `@astrojs/vercel`. Then add the integration:

```js
// astro.config.mjs
import damascus from '@damascus/astro';

export default defineConfig({
  // adapter: …,
  integrations: [damascus({ site: 'site_…', endpoint: 'https://damascus.your-subdomain.workers.dev' })],
});
```

Both values are public; they appear in every page. Leave them out to use the `DAMASCUS_SITE_KEY` and `DAMASCUS_URL` environment variables instead. The integration adds its own middleware and the browser script, so there's nothing else to wire up.

On the page with the test:

```astro
---
import Experiment from '@damascus/astro/Experiment.astro';
import Variant from '@damascus/astro/Variant.astro';

export const prerender = false;
---

<Experiment id="homepage-hero">
  <Variant name="a"><h1>Furniture built to outlast trends</h1></Variant>
  <Variant name="b"><h1>Solid wood, delivered in two weeks</h1></Variant>
</Experiment>

<a href="/shop" data-dx-goal="hero-cta">Shop the collection</a>
```

### Next.js

`@damascus/next` isn't packaged for other projects yet. [examples/next-site](../examples/next-site) shows the full setup, which takes three files:

```ts
// proxy.ts
import { damascusProxy } from '@damascus/next/proxy';

export const proxy = damascusProxy(); // DAMASCUS_SITE_KEY and DAMASCUS_URL from .env.local

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

```tsx
// app/layout.tsx
import { DamascusProvider } from '@damascus/next';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <DamascusProvider>{children}</DamascusProvider>
      </body>
    </html>
  );
}
```

```tsx
// app/page.tsx
import { Experiment, Variant } from '@damascus/next';

export default function Home() {
  return (
    <Experiment id="homepage-hero">
      <Variant name="a"><h1>Furniture built to outlast trends</h1></Variant>
      <Variant name="b"><h1>Solid wood, delivered in two weeks</h1></Variant>
    </Experiment>
  );
}
```

A client component inside an `<Experiment>` can read the variant with `useVariant('homepage-hero')` from `@damascus/next/client`. Put `<Experiment id="…">` around a client component on its own to give it the variant without `<Variant>` children.

## 8. Read the results

Open the test in the web app. For each goal it shows the verdict, how close the test is to the minimums, each variant's numbers and a check that the split looks right. Or ask the API:

```sh
api GET "/api/experiments/$EXPERIMENT/results" | jq '.data.goals[0].analysis'
```

For each goal and variant you get visitors, conversions, the conversion rate and the chance to beat the control. You also get a check that the split looks right (sample ratio mismatch), and a verdict. Damascus gives no verdict before 7 days and 300 conversions per variant.

## Checking a page

- `?dx_force=homepage-hero:b` shows a variant without counting the view.
- `?dx_debug=1` makes the browser script report what it does in the console.
- Pages with a test send `x-dx-variants: homepage-hero=b` and a `server-timing` entry, and `Cache-Control: private, no-cache`, so no shared cache keeps one copy for everyone.

## Consent banners

Visitors who need to consent see the control, get no cookie and send nothing until they agree. Tell Damascus about their choice from your banner:

```js
import { consent } from '@damascus/astro/client'; // or '@damascus/next/client'

consent(true); // takes effect on the next page
consent(false); // stops tracking now and deletes the visitor ID
```

## How it works

1. The site's server (Astro middleware or Next.js `proxy.ts`) loads the site's settings from the Worker, picks each visitor's variant and renders only that one. It caches the settings for 30 seconds. If the Worker is slow or down, it shows everyone the control and never breaks the page.
2. The visitor ID is a first-party cookie, `dx_vid`, kept for a year and set by your own server. Safari's seven-day limit on cookies set by scripts doesn't apply.
3. In the browser, a small script (about 3 KB gzipped) reports an exposure for each counted test on the page, once per test, and the conversions for your goals. It sends `text/plain` JSON with `fetch(…, { keepalive: true })`, so the events survive the page closing. It sends nothing without the visitor cookie.
4. The Worker checks each event: that it comes from the site's domain, that it isn't from a bot, and that the variant is the one this visitor would get. A conversion counts only for a visitor with an exposure. Results are worked out from D1 when you ask for them.
5. The web app is a set of static files the Worker serves from your account, on the same origin as the API, under a strict Content Security Policy. Signing in swaps the API token for a session cookie: HttpOnly, SameSite=Strict and, over HTTPS, `__Host-` prefixed. Sessions aren't stored anywhere; the cookie carries its own expiry, signed with a key derived from the token. So signing out ends the session in that browser only, and changing the token ends them all.

## Rate limits

The Worker limits requests per client address, counted per Cloudflare location:

- `/api`, signing in included: 120 a minute.
- `/config` and `/e`: 300 a minute each.

To change them, edit `ratelimits` in `packages/edge/wrangler.jsonc` and deploy again.

## Limits to know about

- Tests run only on pages rendered on demand. A prerendered page shows the control and sets no cookie. Prebuilt static variants are planned.
- Only A/B tests for now: no split URL or multivariate tests.
- A site serves up to 100 tests at once (running, paused, or finished with a winner) and has up to 200 goals. Launching or adding past that returns 409 `limit_reached`: archive finished tests, or delete goals you no longer use.
- When two changes to the same test arrive at the same moment, one of them returns 409 `conflict`. Send it again.
- Visitors' countries come from geo headers, which only your host should set. If your site's server takes requests straight from the internet, without Cloudflare, Vercel or Netlify in front, a visitor can send `cf-ipcountry` themselves and pick their own country. That changes only what they see: whether they're asked for consent, and which audience rules match them.
- Audience rules are checked on every request, not stored. A visitor who stops matching sees the control from then on, and the exposure they already had still counts.
- A once-only goal counts again after the visitor's next new exposure, for example when a changed split starts a new period.
- A `submit` goal with `successOnly` waits for Webflow's success message on Webflow forms. On other forms it counts when the browser submits the form, after its own validation passes.
- Next.js: `<Experiment>` reads the request, so its page is rendered dynamically. `useVariant` reads the nearest `<Experiment>`, not the layout. Caching headers you set for a page in `next.config` aren't removed for pages with tests, so don't add any there. Next.js 15 with `middleware.ts` should work but isn't tested.

## Updating

```sh
git pull
pnpm install
cd packages/edge
pnpm run deploy
pnpm run db:migrate
```
