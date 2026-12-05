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
│   ├── firebase-hosting-merge.yml         # Build & deploy to live Firebase Hosting on push to master
│   ├── firebase-hosting-pull-request.yml  # Build & deploy Firebase preview channel on PRs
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
│   │   ├── chapters.ts                    # Firestore Chapters loader, ISO code derivation, member helpers & showcases
│   │   ├── firestore-rest.js              # Service Account OAuth2/REST reader used by CI builds
│   │   └── firebase.js                    # Firebase app, Firestore client & optional App Check initialization
│   ├── media/                             # Local logos, workshop photos, and mentor portraits
│   ├── pages/
│   │   ├── index.astro                    # Landing page (hero topo canvas, 3D globe, milestones, reflections)
│   │   ├── about.astro                    # Mission, values, and newsletter teaser
│   │   ├── mentors.astro                  # Mentor profiles
│   │   ├── youth-leaders.astro            # Chapter directory with country-outline cards & member modal
│   │   ├── [country].astro                # Dynamic static routes at /<iso2> (e.g., /au, /ca, /in, /gb, /us)
│   │   ├── events/
│   │   │   ├── index.astro                # Upcoming events calendar & links to past/outreach
│   │   │   ├── outreach.astro             # Youth Leader outreach initiatives
│   │   │   └── past/
│   │   │       ├── index.astro            # Past I-GYM programs archive
│   │   │       └── igym-2025.astro        # I-GYM'25 Bangalore workshop write-up
│   │   ├── get-involved.astro             # Application form submitting to Firestore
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
├── .firebaserc                            # Default Firebase project: igymweb
├── .env.example                           # Optional env vars (e.g. App Check reCAPTCHA v3 site key)
├── package.json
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
- `/get-involved` — Application form that validates input client-side and writes submissions to Firestore (fallback email: `igymyouth@gmail.com`).
- `/404` (`src/pages/404.astro`) — Custom site-styled 404 page built to `dist/404.html`.

## Firestore Data & Static Generation

Firebase configuration lives in `src/lib/firebase.js`.

- **`Chapters` collection** (read via `getChapters()` in `src/lib/chapters.ts` for `/`, `/youth-leaders`, and `/<iso2>`):
  - Expected fields per document: `name` (string), `flag` (two-character regional indicator flag emoji, e.g. `"🇮🇳"`), `memberList` (array of leader name strings or `{ name, bio }` objects), `members` (number), `lat` (number), `lng` (number), and optional `code` (two-letter ISO override).
  - `flagToIsoCode()` in `src/lib/chapters.ts` derives the lowercase two-letter route slug from `flag` unless an explicit `code` is provided.
  - Because `astro.config.mjs` produces a static build (`output: "static"`), `Chapters` is queried **at build time** during `npm run build` (and per request during `npm run dev`). Updating `Chapters` in Firestore requires rebuilding and redeploying the site (for example via the manual `sheet-sync-deploy.yml` workflow) for production changes to take effect.
  - In CI/deploy workflows (`FIREBASE_SERVICE_ACCOUNT` set via `FIREBASE_SERVICE_ACCOUNT_IGYMWEB`), `src/lib/firestore-rest.js` authenticates directly with Firestore via Google OAuth2 so builds succeed even when browser API keys are referrer-restricted or App Check is enforced. Local and fork builds without a service account fall back to the Web SDK.
- **`Applications` collection** (written client-side in `src/pages/get-involved.astro`):
  - Stores `{ name, email, location, interest, message, timestamp }` on form submission.
- **Security & Rules (`firestore.rules` & `firebase.json`):**
  - `firestore.rules` locks `Chapters` to read-only (`allow write: if false`) and makes `Applications` a write-only drop-box (`allow read, update, delete: if false`) with strict field/size/allowlist checks.
  - `firebase.json` configures Hosting security headers (`X-Content-Type-Options`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`) plus tiered caching (`no-cache` for HTML/metadata, 1-year `immutable` for `/_astro/**`, and 24-hour cache for `/ca/photos/**` and root `.svg` assets).
  - Optional **Firebase App Check (reCAPTCHA v3)** activates on `/get-involved` submission when `PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` is configured (see `.env.example`).

## Adding Country Custom Content

Country pages support an optional `custom` section defined in `CHAPTER_CUSTOM_CONTENT` inside `src/lib/chapters.ts`, keyed by lowercase two-letter ISO code:

1. Place any standalone static site files or assets under `public/<iso2>/` (avoid creating a `public/<iso2>/index.html`, as Astro outputs the main country page to `dist/<iso2>/index.html`).
2. Add an entry to `CHAPTER_CUSTOM_CONTENT` in `src/lib/chapters.ts` with `eyebrow`, `title`, `description`, `links`, and an optional `embedUrl`.
3. If the country is not yet in Firestore `Chapters`, add a fallback entry in `src/lib/chapters.ts` (as done for `CANADA_FALLBACK`) until its Firestore document is created.

## Local Development, Checks & Build

Requires Node.js and npm.

```bash
npm install
npm run dev       # Starts dev server at http://localhost:4321
npm run check     # Runs Astro & TypeScript diagnostics (astro check)
npm run typecheck # Runs TypeScript strict check (tsc --noEmit)
```

Build, test, and preview the production bundle locally:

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
