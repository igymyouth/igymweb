# IGYM — International Geoscience Youth Movement

Website for the **International Geoscience Youth Movement (I-GYM)**, built with [Astro](https://astro.build/) around a topographic survey-sheet design system: cream map paper (`#F8F1E3` / `#FFFBF3`), burnt orange (`#B04E17`), golden ochre (`#E3A52B`), deep umber sections (`#3D2716`), and hairline sheet dividers.

- **Production:** `https://i-gymyouth.org` (Cloudflare Workers Custom Domain, Hybrid SSR + Static `ASSETS`)
- **Operations & CMS Hub:** [GeoHive](https://geohive.i-gymyouth.org) (`igymyouth/geohive`)

## Tech Stack

- **Framework:** Astro (`^7.4.14`, Hybrid SSR `output: "server"` via `@astrojs/cloudflare` with `imageService: "compile"`) and strict TypeScript (`astro/tsconfigs/strict`, `@astrojs/check`)
- **Edge & Caching:** Cloudflare Workers (`wrangler.jsonc`), static `ASSETS` (`export const prerender = true`), `s-maxage` + `caches.default` edge caching (`src/middleware.ts`), and `public/_headers`
- **Dynamic Content & Forms:** GeoHive public JSON feeds (`/api/public/chapters`, `/api/public/events`, `/api/public/members`, `/api/public/pages`, `/api/public/config`) + Firebase (`^12.16.0`) write-only Cloud Firestore drop-box (`Applications` collection + App Check / reCAPTCHA Enterprise on `/get-involved`)
- **Maps & Carousels:** `maplibre-gl` (`^6.0.0`) with bundled Natural Earth GeoJSON (`src/data/countries.geojson`); `swiper` (`^14.0.6`)
- **Typography & Flags:** Google Fonts (`Fraunces`, `Figtree`, `IBM Plex Mono`) and `flag-icons` SVGs on chapter tiles and country pages

## Project Structure

```text
.
├── .github/workflows/
│   └── ci.yml                             # Verify (cf-typegen, check, typecheck, build, test), PR previews, CF Worker deploy on master, & manual workflow_dispatch rebuilds triggered from GeoHive
├── public/
│   ├── _headers                           # Cloudflare Workers Static Assets security headers, CSP (incl. scoped /ca/* cdnjs allowance) & tiered cache rules
│   ├── robots.txt                         # Allow: / + sitemap pointer
│   ├── ca/                                # Canadian Chapter's Geological Sites of Canada atlas & assets
│   ├── lk/                                # Sri Lankan Chapter's Geological Sites of Sri Lanka atlas (app: scripts/lk-atlas-app.js; photos in GeoHive B2)
│   ├── at/                                # Austrian Chapter's Geological Sites of Austria atlas (app: scripts/at-atlas-app.js)
│   ├── au/                                # Australian Chapter's Geological Sites of Australia atlas (app: scripts/au-atlas-app.js)
│   ├── de/                                # German Chapter's Geological Sites of Germany atlas (app: scripts/de-atlas-app.js)
│   ├── fr/                                # French Chapter's Geological Sites of France atlas (app: scripts/fr-atlas-app.js)
│   │   ├── geological-sites-of-canada.html
│   │   ├── geological-sites-of-canada.csv
│   │   ├── photo-credits.txt
│   │   └── README.txt
│   ├── topo-lines.svg                     # Contour-line background for page intro headers
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── FaultLine.astro                # Hairline section divider (.sheet-rule)
│   │   ├── Footer.astro                   # Site footer with IGEO partner badge
│   │   └── Nav.astro                      # Sticky header, Events dropdown, GeoHive CTA & responsive navigation
│   ├── data/
│   │   ├── countries.geojson              # Natural Earth country geometries for globe & outlines
│   │   ├── countries-detail.geojson       # Natural Earth 1:10m shapes for small chapters (SG, HK)
│   │   ├── outreach-local.ts              # Outreach stories kept in the site, shown alongside GeoHive's (GeoHive wins on a matching slug)
│   │   └── outline-art.js                 # Custom SVG card outlines (e.g. Singapore)
│   ├── layouts/
│   │   └── Layout.astro                   # Base HTML shell, metadata, and Google Fonts
│   ├── lib/
│   │   ├── application-validation.js      # Client-side /get-involved form & contact number validation
│   │   ├── cf-env.ts                      # Safe cloudflare:workers env accessor (Node prerender + Workerd SSR)
│   │   ├── chapters.ts                    # GeoHive /api/public/chapters loader (sole chapter source since 2026-12-12)
│   │   ├── firestore-rest.js              # Legacy Service Account OAuth2/REST helper (retained for tests only; not used by site build/runtime)
│   │   ├── firebase.js                    # Firebase app, Firestore client & fail-closed App Check initialization (site key required for submissions)
│   │   ├── geohive.ts                     # GeoHive public API client, media URL resolver & safe Markdown renderer
│   │   └── html-sanitize.ts               # Allowlist sanitizer for GeoHive chapter custom_html (mirrored in geohive/src/lib/html-sanitize.ts — keep in sync)
│   ├── media/                             # Text-only since the 2026-12-11 B2 migration (projections.json + folder READMEs); raster media lives in GeoHive B2 via src/data/*-media manifests
│   ├── middleware.ts                      # Security headers, CSP, GeoHive dynamic 301 redirects & caches.default SSR cache
│   ├── pages/
│   │   ├── index.astro                    # Prerendered landing page (hero topo canvas, 3D globe, milestones, reflections)
│   │   ├── about.astro                    # Prerendered mission & values (with optional GeoHive cms_pages overlay)
│   │   ├── i-gym-committee.astro          # Prerendered I-GYM Committee: coordinator & mentor profiles
│   │   ├── youth-leaders.astro            # Prerendered chapter directory with country-outline cards & member modal
│   │   ├── [country].astro                # Dynamic SSR chapter pages at /<iso2> (members, schedule, outreach, custom HTML)
│   │   ├── [country]/
│   │   │   └── geological-sites.astro     # Standalone per-chapter atlas page at /<iso2>/geological-sites (common GeoMap + hardcoded chapter config; only chapters with a config + published GeoHive geo map)
│   │   ├── members/
│   │   │   └── [slug].astro               # Dynamic SSR correlated Youth Leader profile pages from GeoHive
│   │   ├── events/
│   │   │   ├── index.astro                # Dynamic SSR upcoming events calendar & GeoHive registration links
│   │   │   ├── outreach.astro             # Dynamic SSR outreach stories (GeoHive + local fallback)
│   │   │   └── past/
│   │   │       ├── index.astro            # Dynamic SSR past I-GYM programs archive
│   │   │       ├── [slug].astro           # Dynamic SSR past event write-ups from GeoHive
│   │   │       ├── igym-2025.astro        # Prerendered I-GYM'25 Bangalore workshop write-up
│   │   │       └── igym-2026.astro        # Prerendered I-GYM'26 Bangalore workshop write-up
│   │   ├── sitemap.xml.ts                 # Dynamic SSR sitemap (static routes + GeoHive chapter/member/past-event slugs, s-maxage cache)
│   │   ├── get-involved.astro             # Prerendered application form submitting to Firestore
│   │   ├── privacy.astro                  # Prerendered Privacy Policy & data handling notice
│   │   └── 404.astro                      # Prerendered custom not-found page (dist/client/404.html)
│   ├── scripts/
│   │   ├── chapter-globe.ts               # MapLibre 3D globe (/) and chapter locator map (/<iso2>)
│   │   ├── geo-map-app.js                 # Common GeoMap engine (Canadian chapter's atlas app adapted to GeoHive data; used by GeoMap.astro)
│   │   ├── geo-map.css                    # Atlas styles scoped under .geo-map-app
│   │   ├── d3.v7.min.js                   # Vendored D3 7.9.0 (exact build the Canada atlas page loads)
│   │   ├── country-names.ts               # Chapter-to-Natural Earth name normalization
│   │   ├── country-outlines.ts            # Build-time SVG path generator for Youth Leaders tiles
│   │   └── topo-map.ts                    # Interactive hero topographic canvas & milestone counters
│   └── styles/
│       └── global.css                     # Design tokens, typography, view transitions, cards, tags, buttons
├── astro.config.mjs                       # @astrojs/cloudflare Hybrid SSR config & /mentors -> /i-gym-committee redirect
├── AGENTS.md                              # Agent execution standards (docs sync, legal notices & mandatory turn commits)
├── TODO.md                                # SSR-native & GeoHive-native refactor roadmap
├── wrangler.jsonc                         # Cloudflare Worker config (ASSETS, GEOHIVE_API_BASE)
├── firebase.json                          # Firestore rules deployment config (hosting retired)
├── firestore.rules                        # Firestore security & schema rules for Chapters and Applications
├── LICENSE-CODE                           # Verbatim GNU General Public License v3.0 (source code)
├── LICENSE-CONTENT                        # Verbatim CC BY-SA 4.0 (content, docs, & media)
├── .firebaserc                            # Firebase project: igymweb (used for Firestore Applications rules)
├── .env.example                           # Optional env vars (e.g. App Check reCAPTCHA Enterprise site key)
├── package.json
├── tests/
│   └── build.test.mjs                     # Hybrid build, headers/CSP, rules/JWT, & Workerd SSR integration tests
└── tsconfig.json
```

## Pages & Routing

- **Prerendered Static `ASSETS` (`0` Worker invocations):**
  - `/` — Interactive topographic hero canvas, lazy-loaded 3D MapLibre globe, global GeoMap (`src/components/GeoMap.astro`, all published chapter maps merged from GeoHive `/api/public/geo-map` with chapter/region/kind filters), live chapter/member milestone counters from `getChapters()`, photo carousel, participant reflections, and `GeoHive ↗` CTA.
  - `/about` — Mission, Earth Systems Approach values, and newsletter/stories teaser (overlays `cms_pages` `about` from GeoHive if published — fetched at build time because the page is prerendered, so CMS edits need a rebuild until the SSR migration in TODO Phases 1–3 lands).
  - `/i-gym-committee` — Coordinator and mentor profiles (`/mentors` permanently redirects here).
  - `/youth-leaders` — Directory of active chapters rendered as grid-paper tiles with build-time SVG country outlines and modal rosters linking to `/members/<slug>` and `/<iso2>`.
  - `/events/past/igym-2025` & `/events/past/igym-2026` — Flagship workshop write-up pages.
  - `/get-involved` — Application form validated client-side and written to Cloud Firestore `Applications` (fallback email: `igymyouth@gmail.com`).
  - `/privacy` & `/404` — Privacy Policy and custom 404 page (`dist/client/404.html`).
- **Dynamic SSR Routes (`s-maxage` + `caches.default` edge cache):**
  - `/<iso2>` (`src/pages/[country].astro`) — Country-specific chapter pages serving live GeoHive chapter coordinators, MapLibre GL locator map, upcoming chapter schedule, chapter outreach links, `custom_html` showcase (e.g. `/ca` embeds *Geological Sites of Canada* from GeoHive D1; sanitized at this render sink by `src/lib/html-sanitize.ts`, including its chapter-scoped case-by-case JS/iframe allowlist — see `CUSTOM_HTML_ALLOWLIST` there), and the common chapter GeoMap (`#geo-map` from GeoHive `geo_map` summaries + `/api/public/chapters/<code>/geo-map`, with the chapter's hardcoded bespoke-atlas parameters from `src/lib/chapter-geomaps.ts` when configured) for every chapter **except the six bespoke-atlas chapters (`ca`, `lk`, `at`, `au`, `de`, `fr`)**, which retain their bespoke atlases on this page by operator-directed exception until migrated (their sites appear in the homepage global map once seeded in GeoHive — currently only `ca`).
  - `/members/<slug>` (`src/pages/members/[slug].astro`) — Individual Youth Leader profile pages from GeoHive (edited by the leader in GeoHive's **My Personal Page**, coordinator-approved), with an **Outreach led** section (approved upcoming outreach + published stories credited to the leader, from `member.outreach`).
  - `/geo-map` (`src/pages/geo-map.astro`) — Standalone Global Geo Map page (all published chapter maps, `?chapter=<code>` preselects the chapter filter); linked from the navbar, chapter embeds, and the footer.
  - `/<iso2>/geological-sites` (`src/pages/[country]/geological-sites.astro`) — Standalone per-chapter Geological Sites atlas (common GeoMap engine + the chapter's hardcoded bespoke-atlas parameters from `src/lib/chapter-geomaps.ts` / `src/data/chapter-geomap-config.json`: admin-1 basemap asset in `public/geomaps/<code>-basemap.json`, tuned projection/graticule, curated place labels, hero, five-site highlights, footer). GeoHive supplies site data only. Exists only where a config exists **and** a geo map is published (404 otherwise); listed in the sitemap under the same condition. Configured chapter embeds link here as "Open full-screen".
  - `/events`, `/events/outreach`, `/events/past`, `/events/past/<slug>` — Live GeoHive-backed upcoming schedule, outreach stories with B2 galleries (leader bylines link to `/members/<slug>`; a **Coming up** list shows approved upcoming outreach from GeoHive's `upcomingOutreach` — title, date, town, leader only), and dynamic past-event archives.
- **Dynamic Edge Redirects:** `src/middleware.ts` enforces `301` redirects from GeoHive's `igymweb.redirects` config (`/api/public/config`, e.g. `/uk` → `/gb`, `/usa` → `/us`, `/korea` → `/kr`).

## Security Architecture & Data

- **GeoHive Public Feeds (`src/lib/geohive.ts`):** Reads edge-cached read-only endpoints (`/api/public/chapters`, `/api/public/events`, `/api/public/members`, `/api/public/pages`, `/api/public/config`).
- **Firestore Security Rules ([firestore.rules](firestore.rules)):**
  - `Chapters`: client reads/writes denied (`false`); member/chapter updates are managed in GeoHive D1.
  - `Applications`: strict write-only drop-box (`allow read, update, delete: if false`) with strict field allowlist, email/phone regex validation, `interest` allowlist, and `timestamp == request.time`. Deploy rule changes via `firebase deploy --only firestore:rules`.
- **Firebase App Check & API Key Restrictions (`src/lib/firebase.js`):** Lazy-loads `ReCaptchaEnterpriseProvider` on `/get-involved` submit and **fails closed** (generic error, nothing written) when `PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` is unset; browser key is referrer-restricted in GCP Console to `i-gymyouth.org`.
- **Security Headers & Caching (`public/_headers`, `src/middleware.ts`):** Enforces `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and strict `Content-Security-Policy` (including `https://geohive.i-gymyouth.org` for live media/API access and `frame-src`) across both static `ASSETS` and SSR HTML responses; cdnjs (D3) is allowed only under the more-specific `/ca/*` block in `_headers` for the Canada atlas document and the path-scoped SSR `/ca` CSP variant in `src/middleware.ts`. Uppercase country paths (`/CA`) 301 to lowercase before any cache lookup.

## Local Development, Checks & Deployment

Requires **Node.js `>= 22.23.4`** (CI runs Node `24`) and **npm**.

```bash
npm install
npm run lint:style  # Zero-dependency style/hygiene lint (scripts/lint.mjs)
npm run cf-typegen  # Generates Worker Env bindings in worker-configuration.d.ts
npm run dev         # Starts dev server at http://localhost:4321
npm run check       # Runs Astro & TypeScript diagnostics (astro check)
npm run typecheck   # Runs TypeScript strict check (tsc --noEmit)
npm run build       # Outputs hybrid build to dist/client & dist/server
npm test            # Verifies static assets, rules/CSP, and Workerd SSR routes
npm run preview     # Runs local Wrangler dev server
```

- **Automatic CI/CD (`.github/workflows/ci.yml`):**
  - Runs `npm run lint:style` (zero-dependency style/hygiene lint) before `cf-typegen`, `check`, `typecheck`, `build`, and `test`, with `contents: read` + `pull-requests: write` (preview comments) permissions. Deploy-capable events (push to `master` / `workflow_dispatch`) fail loudly if `CLOUDFLARE_API_TOKEN`, the `PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` variable, or (on GeoHive dispatch) `GEOHIVE_DEPLOY_TOKEN` is missing; PR events warn only.
  - Same-repo pull requests run verification + upload an isolated Worker preview (`wrangler versions upload --preview-alias pr-<N>`) and comment the preview URL on the PR. `wrangler.jsonc` sets `"workers_dev": false` (production is only on the `i-gymyouth.org` custom domain) and `"preview_urls": true`. The preview flag is needed because declaring `routes` otherwise turns preview URLs off as well (Cloudflare error 1042). The flag is applied by the production `wrangler deploy`.
  - Pushes to `master` verify, build, test, and deploy to Cloudflare Workers (`igymweb` → `https://i-gymyouth.org`).
  - GeoHive's dashboard **Dispatch Build** button dispatches this same workflow manually (`workflow_dispatch` on `master` with the deploy `job_id`); GeoHive allowlists dispatch to `ci.yml`@default-branch only and the workflow reports completion back to GeoHive's `/api/deploy/callback`. (The former attested-patch `geohive-deploy.yml` was retired 2026-12-11: it had never run, and patch-based deploys are no longer supported — deploy code changes via git push.)
- **Execution & Documentation Standards ([AGENTS.md](./AGENTS.md), [TODO.md](./TODO.md)):** Every work turn must update `TODO.md`, `README.md` (if structure/routes/commands change), parent `PROJECT_CONTEXT.md` & `EXPANSION_CONTEXT.md`, and `/privacy` (if data handling changes), run verification checks before code changes, and commit repository changes before finishing.

## License

This repository uses **split (dual) licensing** depending on the type of material:

- **Source code** — All application source code, scripts, components, templates, stylesheets, configuration, and tests (including `src/components/`, `src/layouts/`, `src/lib/`, `src/pages/`, `src/scripts/`, `src/styles/`, `tests/`, `.github/workflows/`, `astro.config.mjs`, `wrangler.jsonc`, `firebase.json`, `firestore.rules`, `package.json`, `tsconfig.json`, and interactive HTML/JS/CSS code in `public/ca/geological-sites-of-canada.html`, `public/lk/geological-sites-of-sri-lanka.html`, `public/at/geological-sites-of-austria.html`, `public/au/geological-sites-of-australia.html`, `public/de/geological-sites-of-germany.html` and `public/fr/geological-sites-of-france.html`):
  Licensed under the **GNU General Public License v3.0 (`GPL-3.0-only`)** — see [LICENSE-CODE](./LICENSE-CODE).
- **Content, documentation & media** — Editorial text, educational write-ups, `README.md`, `src/data/` content and datasets, and static text/data assets under `public/` (including `public/ca/`, `public/lk/`, `public/at/`, `public/au/`, `public/de/` and `public/fr/` datasets and text files). Raster media itself is hosted in GeoHive B2 public media (served via `geohive.i-gymyouth.org/api/media/public/...`) and referenced from `src/data/*-media` manifests — binaries under `src/media/` are rejected by `scripts/lint.mjs`:
  Licensed under **Creative Commons Attribution-ShareAlike 4.0 International (`CC BY-SA 4.0`)** — see [LICENSE-CONTENT](./LICENSE-CONTENT) or https://creativecommons.org/licenses/by-sa/4.0/.
- **Third-party assets & trademarks** — Bundled third-party assets retain their respective upstream licenses and attributions (for example, Wikimedia Commons photographs documented in [public/ca/photo-credits.txt](./public/ca/photo-credits.txt) and Natural Earth public domain boundaries in `src/data/*.geojson`). Organization and partner logos (hosted in GeoHive B2, listed in `src/data/site-media.ts`) remain subject to their respective trademark and brand usage rights.
