# IGYM — International Geoscience Youth Movement

Website for the **International Geoscience Youth Movement (I-GYM)**, built with [Astro](https://astro.build/) around a topographic survey-sheet design system: cream map paper (`#F8F1E3` / `#FFFBF3`), burnt orange (`#B04E17`), golden ochre (`#E3A52B`), deep umber sections (`#3D2716`), and hairline sheet dividers.

## Tech Stack

- **Framework:** Astro (`^7.4.14`, static output to `dist/`) with TypeScript (`astro/tsconfigs/strict`, `@astrojs/check`)
- **Backend / Hosting:** Firebase (`^12.16.0`) — Cloud Firestore (`Chapters` and `Applications` collections) & Firebase Hosting (`igymweb`)
- **Maps & Carousels:** `maplibre-gl` (`^6.0.0`) with bundled Natural Earth GeoJSON (`src/data/countries.geojson`) and 3D globe/flat-map styles; `swiper` (`^14.0.6`)
- **Typography & Flags:** Google Fonts (`Fraunces`, `Figtree`, `IBM Plex Mono`) and `flag-icons` SVGs on chapter tiles and country pages

## Project Structure

```text
.
├── .github/workflows/
│   ├── ci.yml                             # PR & master verification (check, typecheck, build, test)
│   ├── firebase-hosting-merge.yml         # Check, test, build & deploy live Firebase Hosting on push to master
│   ├── firebase-hosting-pull-request.yml  # Check, test, build & deploy Firebase preview channel on PRs
│   └── sheet-sync-deploy.yml              # Manual workflow_dispatch build & live deploy (e.g. sheet sync)
├── public/
│   ├── ca/                                # Canadian Chapter's Geological Sites of Canada atlas & assets
│   │   ├── geological-sites-of-canada.html
│   │   ├── geological-sites-of-canada.csv
│   │   ├── photo-credits.txt
│   │   ├── README.txt
│   │   └── photos/
│   ├── topo-lines.svg                     # Contour-line background for page intro headers
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── FaultLine.astro                # Hairline section divider (.sheet-rule)
│   │   ├── Footer.astro                   # Site footer with IGEO partner badge
│   │   └── Nav.astro                      # Sticky header, Events dropdown, & responsive navigation
│   ├── data/
│   │   ├── countries.geojson              # Natural Earth country geometries for globe & outlines
│   │   ├── countries-detail.geojson       # Natural Earth 1:10m shapes for small chapters (SG, HK)
│   │   ├── events.js                      # Past events & outreach entries for /events/*
│   │   ├── member-details.js              # Optional Youth Leader role/institution/bio/photo extras
│   │   └── outline-art.js                 # Custom SVG card outlines (e.g. Singapore)
│   ├── layouts/
│   │   └── Layout.astro                   # Base HTML shell, metadata, and Google Fonts
│   ├── lib/
│   │   ├── application-validation.js      # Client-side /get-involved form & contact number validation
│   │   ├── chapters.ts                    # Firestore Chapters loader, ISO code derivation, member helpers & showcases
│   │   ├── firestore-rest.js              # Service Account OAuth2/REST reader used by CI builds
│   │   └── firebase.js                    # Firebase app, Firestore client & optional App Check initialization
│   ├── media/                             # Local logos, workshop photos, and mentor portraits
│   ├── pages/
│   │   ├── index.astro                    # Landing page (hero topo canvas, 3D globe, milestones, reflections)
│   │   ├── about.astro                    # Mission, values, and newsletter teaser
│   │   ├── i-gym-committee.astro          # I-GYM Committee: coordinator & mentor profiles
│   │   ├── youth-leaders.astro            # Chapter directory with country-outline cards & member modal
│   │   ├── [country].astro                # Dynamic static routes at /<iso2> (e.g., /au, /ca, /in, /gb, /us)
│   │   ├── events/
│   │   │   ├── index.astro                # Upcoming events calendar & links to past/outreach
│   │   │   ├── outreach.astro             # Youth Leader outreach initiatives
│   │   │   └── past/
│   │   │       ├── index.astro            # Past I-GYM programs archive
│   │   │       └── igym-2025.astro        # I-GYM'25 Bangalore workshop write-up
│   │   ├── get-involved.astro             # Application form submitting to Firestore
│   │   ├── privacy.astro                  # Privacy Policy & data handling notice
│   │   └── 404.astro                      # Custom not-found page (dist/404.html)
│   ├── scripts/
│   │   ├── chapter-globe.ts               # MapLibre 3D globe (/) and chapter locator map (/<iso2>)
│   │   ├── country-names.ts               # Firestore chapter-to-Natural Earth name normalization
│   │   ├── country-outlines.ts            # Build-time SVG path generator for Youth Leaders tiles
│   │   └── topo-map.ts                    # Interactive hero topographic canvas & milestone counters
│   └── styles/
│       └── global.css                     # Design tokens, typography, view transitions, cards, tags, buttons
├── astro.config.mjs
├── firebase.json                          # Firebase Hosting headers/CSP & Firestore rules path
├── firestore.rules                        # Firestore security & schema rules for Chapters and Applications
├── LICENSE-CODE                           # Verbatim GNU General Public License v3.0 (source code)
├── LICENSE-CONTENT                        # Verbatim CC BY-SA 4.0 (content, docs, & media)
├── .firebaserc                            # Default Firebase project: igymweb
├── .env.example                           # Optional env vars (e.g. App Check reCAPTCHA Enterprise site key)
├── package.json
├── tests/
│   └── build.test.mjs                     # Post-build, data schema, security rule/CSP, and JWT unit tests
└── tsconfig.json
```

## Pages & Routing

- `/` — Landing page with interactive topographic hero canvas, interactive 3D Natural Earth chapter globe (clicking markers or chapter countries opens a summary card linking to `/youth-leaders#<slug>`), live chapter/member milestone counters from `getChapters()`, photo carousel, and participant reflections.
- `/about` — Mission, Earth Systems Approach values, and newsletter/stories teaser.
- `/mentors` — Profiles of I-GYM mentors.
- `/youth-leaders` — Directory of active chapters rendered as grid-paper tiles with SVG country outlines. Selecting a tile (or visiting `/youth-leaders#<slug>`) opens a `<dialog>` member roster modal with optional profiles from `src/data/member-details.js` and a button linking to the chapter's dedicated `/<iso2>` page.
- `/<iso2>` (`src/pages/[country].astro`) — Country-specific chapter pages generated at build time via `getStaticPaths()` using lowercase ISO 3166-1 alpha-2 codes (for example `/au`, `/ca`, `/in`, `/gb`, `/us`). Each page includes:
  - Chapter metadata tags (leader count, ISO code, coordinates)
  - **Chapter coordinators** list (enriched via `member-details.js`)
  - **Chapter footprint** MapLibre GL Natural Earth locator map (`initChapterLocator`)
  - Optional **Chapter showcase** (`chapter.custom`) for country-specific projects (used on `/ca` to embed the Canadian Chapter's *Geological Sites of Canada* D3 atlas, CSV dataset, and photo credits)
  - Previous/next chapter navigation
- `/events`, `/events/past`, `/events/past/igym-2025`, `/events/outreach` — Event calendar, past program highlights, workshop write-ups, and Youth Leader outreach initiatives (driven by `src/data/events.js`).
- `/get-involved` — Application form that validates input client-side (including international contact number validation) and writes submissions to Firestore (fallback email: `igymyouth@gmail.com`).
- `/privacy` — Privacy Policy explaining `/get-involved` application data handling, cookieless Cloudflare Web Analytics, Firebase App Check / Fraud Defense, and contact/deletion rights.
- `/404` (`src/pages/404.astro`) — Custom site-styled 404 page built to `dist/404.html`.

## Firestore Data & Static Generation

Firebase configuration lives in `src/lib/firebase.js`.

- **`Chapters` collection** (read via `getChapters()` in `src/lib/chapters.ts` for `/`, `/youth-leaders`, and `/<iso2>`):
  - Expected fields per document: `name` (string), `flag` (two-character regional indicator flag emoji, e.g. `"🇮🇳"`), `memberList` (array of leader name strings or `{ name, bio }` objects), `members` (number), `lat` (number), `lng` (number), and optional `code` (two-letter ISO override).
  - `flagToIsoCode()` in `src/lib/chapters.ts` derives the lowercase two-letter route slug from `flag` unless an explicit `code` is provided.
  - Because `astro.config.mjs` produces a static build (`output: "static"`), `Chapters` is queried **at build time** during `npm run build` (and per request during `npm run dev`). Updating `Chapters` in Firestore requires rebuilding and redeploying the site (for example via the manual `sheet-sync-deploy.yml` workflow) for production changes to take effect.
  - In CI/deploy workflows (`FIREBASE_SERVICE_ACCOUNT` set via `FIREBASE_SERVICE_ACCOUNT_IGYMWEB`), `src/lib/firestore-rest.js` authenticates directly with Firestore via Google OAuth2 so builds succeed even when browser API keys are referrer-restricted or App Check is enforced. Local and fork builds without a service account fall back to the Web SDK.
- **`Applications` collection** (written client-side in `src/pages/get-involved.astro`):
  - Stores `{ name, email, phone, location, interest, message, timestamp }` on form submission (no email notification trigger/Cloud Function is configured in this repository; submissions are reviewed directly in Firebase Console).

## Security Architecture & Firebase Configuration

Because this is a static site using the browser Web SDK (`src/lib/firebase.js`), the Firebase `apiKey` is intentionally public — access control relies on Firestore Rules, Service Account build authentication, App Check, Google Cloud API key restrictions, and Hosting HTTP headers:

1. **Firestore Security Rules ([firestore.rules](firestore.rules)):**
   - Wired via `firebase.json` (`"firestore": { "rules": "firestore.rules" }`) — deploy rule edits with `firebase deploy --only firestore:rules` or via **Firebase Console → Firestore → Rules**.
   - `Chapters`: all client reads and writes denied (`allow read: if false; allow write: if false`). Deploy builds read `Chapters` as an authenticated service account via `src/lib/firestore-rest.js`.
   - `Applications`: strict write-only drop-box (`allow read, update, delete: if false`) preventing PII reads from browsers, with `allow create` validating exact keys (`name`, `email`, `phone`, `location`, `interest`, `message`, `timestamp`), string types/bounds (`name` 2–120, `email` 3–254 regex, `phone` 7–25 chars / 7–15 digits regex, `location` 2–160, `message` ≤ 1000), dropdown allowlist values, and `timestamp == request.time`.
   - Default deny rule (`allow read, write: if false`) on all other collections.

2. **Build-Time Service Account Auth (`src/lib/firestore-rest.js`):**
   - Deploy workflows pass `FIREBASE_SERVICE_ACCOUNT: ${{ secrets.FIREBASE_SERVICE_ACCOUNT_IGYMWEB }}` (`github-action-1313695580@igymweb.iam.gserviceaccount.com` with **Cloud Datastore Viewer** permission).
   - Node signs a short-lived RS256 OAuth2 JWT using `node:crypto` and queries Firestore REST API v1 cleanly even when browser API keys are referrer-restricted or App Check is enforced. Local and external-fork builds without credentials fall back to the Web SDK.

3. **Firebase App Check & Spam Protection (`src/lib/firebase.js`, `/get-involved`):**
   - `ensureAppCheck()` lazily loads `firebase/app-check` (`ReCaptchaEnterpriseProvider` for Google Cloud Fraud Defense) **only** on `/get-involved` form submission when `PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` is set at build time (leaving `/` untouched).
   - Production CI builds receive `PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` from **GitHub Settings → Actions → Variables** (`vars.PUBLIC_FIREBASE_APP_CHECK_SITE_KEY`), paired with the Fraud Defense / reCAPTCHA Enterprise provider registered in **Firebase Console → App Check**.

4. **Google Cloud Console API Key Restrictions:**
   - The browser key in `src/lib/firebase.js` is restricted in Google Cloud Console (`igymweb`) to approved website HTTP referrers (`i-gymyouth.org`, `igymweb.web.app`, `igymweb.firebaseapp.com`) and the Firebase/Firestore/App Check APIs used by visitors.

5. **Hosting Security Headers & Tiered Caching ([firebase.json](firebase.json)):**
   - Global `**` headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` (allows `/ca` to embed `/ca/geological-sites-of-canada.html`), `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (disables unused `camera`, `microphone`, `geolocation`), `Cache-Control: no-cache` (ensures HTML and metadata revalidate immediately across Cloudflare/browsers on deploy), and a `Content-Security-Policy` scoped to verified origins (`fonts.googleapis.com`, `fonts.gstatic.com`, `cdn.jsdelivr.net`, `cdnjs.cloudflare.com`, `firestore.googleapis.com` / `*.googleapis.com`, `www.google.com` / `www.gstatic.com`, `static.cloudflareinsights.com` / `cloudflareinsights.com`, `blob:` workers for MapLibre GL, and `frame-ancestors 'self'`).
   - `/_astro/**`: `Cache-Control: public, max-age=31536000, immutable` for Vite content-hashed assets.
   - `/ca/photos/**` and `/*.svg`: `Cache-Control: public, max-age=86400` for un-hashed static graphics/photos.

6. **Dependency Audit Posture (`npm audit`):**
   - Kept clean via Astro `7.4.14`, MapLibre GL `6.21.0`, and Firebase `12.19.0`. Any remaining `@grpc/grpc-js` alert inside `@firebase/firestore` only affects Node gRPC server transport (neither shipped to browsers nor executed by REST builds in CI) and should not be silenced with `npm audit fix --force` (which attempts to downgrade `firebase`) or brittle `overrides`.

## Adding Country Custom Content

Country pages support an optional `custom` section defined in `CHAPTER_CUSTOM_CONTENT` inside `src/lib/chapters.ts`, keyed by lowercase two-letter ISO code:

1. Place any standalone static site files or assets under `public/<iso2>/` (avoid creating a `public/<iso2>/index.html`, as Astro outputs the main country page to `dist/<iso2>/index.html`).
2. Add an entry to `CHAPTER_CUSTOM_CONTENT` in `src/lib/chapters.ts` with `eyebrow`, `title`, `description`, `links`, and an optional `embedUrl`.
3. If the country is not yet in Firestore `Chapters`, add a fallback entry in `src/lib/chapters.ts` (as done for `CANADA_FALLBACK`) until its Firestore document is created.

## Local Development, Checks & Build

Requires **Node.js `>= 22.23.4`** (CI runs Node `24`) and **npm**.

```bash
npm install
npm run dev       # Starts dev server at http://localhost:4321
npm run check     # Runs Astro & TypeScript diagnostics (astro check)
npm run typecheck # Runs TypeScript strict check (tsc --noEmit)
```

Build, test, and preview the production bundle locally *(note: if unauthenticated `Chapters` client reads are disabled in Firebase, set `FIREBASE_SERVICE_ACCOUNT` or `GOOGLE_APPLICATION_CREDENTIALS` in `.env` before running `npm run build` locally)*:

```bash
npm run build     # Outputs static site to dist/
npm test          # Verifies built artifacts, security rules/headers, and data files
npm run preview   # Serves dist/ locally
```

## Deployment

Firebase Hosting is configured in `firebase.json` (serving `dist/`) and `.firebaserc` (project `igymweb`).

- **Automatic CI/CD:**
  - All pushes to `master` and pull requests run `.github/workflows/ci.yml` (`check`, `typecheck`, `build`, `test`).
  - Pull requests trigger `.github/workflows/firebase-hosting-pull-request.yml`, which runs checks/build/tests and deploys a preview channel.
  - Merges/pushes to `master` trigger `.github/workflows/firebase-hosting-merge.yml`, deploying to the `live` channel.
  - Manual/Google Sheets-triggered rebuilds run `.github/workflows/sheet-sync-deploy.yml` (`workflow_dispatch`) to deploy directly to `live`.
- **Manual Firebase CLI deploy:**
  ```bash
  npm run build
  firebase hosting:channel:deploy <channel-name>   # preview channel
  firebase deploy --only hosting,firestore:rules  # production hosting + security rules
  ```

## Styling & Notes

- Design tokens (colors, `--font-display`, `--font-body`, `--font-mono`, `.card`, `.tag`, `.btn`, `.sheet-rule`, `#main > .intro`) live in `src/styles/global.css`.
- Google Fonts (`Fraunces`, `Figtree`, `IBM Plex Mono`) load from `https://fonts.googleapis.com` in `src/layouts/Layout.astro`.

## License

This repository uses **split (dual) licensing** depending on the type of material:

- **Source code** — All application source code, scripts, components, templates, stylesheets, configuration, and tests (including `src/components/`, `src/layouts/`, `src/lib/`, `src/pages/`, `src/scripts/`, `src/styles/`, `tests/`, `.github/workflows/`, `astro.config.mjs`, `firebase.json`, `firestore.rules`, `package.json`, `tsconfig.json`, and interactive HTML/JS/CSS code in `public/ca/geological-sites-of-canada.html`):
  Licensed under the **GNU General Public License v3.0 (`GPL-3.0-only`)** — see [LICENSE-CODE](./LICENSE-CODE).
- **Content, documentation & media** — Editorial text, educational write-ups, `README.md`, `src/data/` content and datasets, `src/media/`, and static assets under `public/` (including `public/ca/` datasets and text files):
  Licensed under **Creative Commons Attribution-ShareAlike 4.0 International (`CC BY-SA 4.0`)** — see [LICENSE-CONTENT](./LICENSE-CONTENT) or https://creativecommons.org/licenses/by-sa/4.0/.
- **Third-party assets & trademarks** — Bundled third-party assets retain their respective upstream licenses and attributions (for example, Wikimedia Commons photographs documented in [public/ca/photo-credits.txt](./public/ca/photo-credits.txt) and Natural Earth public domain boundaries in `src/data/*.geojson`). Organization and partner logos (`src/media/logo.png`, `src/media/igeo-logo.*`) remain subject to their respective trademark and brand usage rights.
