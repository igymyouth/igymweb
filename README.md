# IGYM — International Geoscience Youth Movement

Website for the **International Geoscience Youth Movement (I-GYM)**, built with [Astro](https://astro.build/) around a sediment-core visual system: sandstone and limestone surfaces (`#EAE1C8` / `#F7F2E4`), iron-oxide rust (`#B24F2C`), copper-patina verdigris (`#4E7C6C`), mineral ochre (`#C6982E`), deep slate sections (`#263C49`), and SVG fault-line section dividers.

## Tech Stack

- **Framework:** Astro (`^4.16.0`, static output to `dist/`) with TypeScript (`astro/tsconfigs/strict`)
- **Backend / Hosting:** Firebase (`^12.16.0`) — Cloud Firestore (`Chapters` and `Applications` collections) & Firebase Hosting (`igymweb`)
- **Maps & Carousels:** `maplibre-gl` (`^6.0.0`) with OpenFreeMap Liberty tiles; `swiper` (`^14.0.6`)
- **Typography & Emoji:** Google Fonts (`Fraunces`, `Public Sans`, `IBM Plex Mono`, and `Noto Color Emoji` for cross-platform country flag rendering)

## Project Structure

```text
.
├── .github/workflows/
│   ├── firebase-hosting-merge.yml         # Build & deploy to live Firebase Hosting on push to master
│   └── firebase-hosting-pull-request.yml  # Build & deploy Firebase preview channel on PRs
├── public/
│   ├── ca/                                # Canadian Chapter's Geological Sites of Canada atlas & assets
│   │   ├── geological-sites-of-canada.html
│   │   ├── geological-sites-of-canada.csv
│   │   ├── photo-credits.txt
│   │   ├── README.txt
│   │   └── photos/
│   ├── favicon.svg
│   ├── index.html
│   └── 404.html
├── src/
│   ├── components/
│   │   ├── Contours.astro                 # Background topographic contour SVG
│   │   ├── FaultLine.astro                # Jagged fault-line SVG divider between sections
│   │   ├── Footer.astro                   # Site footer with IGEO partner badge
│   │   └── Nav.astro                      # Sticky header & responsive navigation
│   ├── layouts/
│   │   └── Layout.astro                   # Base HTML shell, metadata, and Google Fonts
│   ├── lib/
│   │   ├── chapters.ts                    # Firestore Chapters loader, ISO code derivation, custom showcase registry
│   │   └── firebase.js                    # Firebase app & Firestore client initialization
│   ├── media/                             # Local logos, workshop photos, and mentor portraits
│   ├── pages/
│   │   ├── index.astro                    # Landing page (hero, log carousel, reflections, chapter map)
│   │   ├── about.astro                    # Mission, values, and IGEO context
│   │   ├── mentors.astro                  # Mentor profiles
│   │   ├── youth-leaders.astro            # Chapter directory & Youth Leaders cards
│   │   ├── [country].astro                # Dynamic static routes at /<iso2> (e.g., /au, /ca, /in, /gb, /us)
│   │   ├── events.astro                   # Upcoming & past events
│   │   └── get-involved.astro             # Application form submitting to Firestore
│   └── styles/
│       └── global.css                     # Design tokens, typography, cards, tags, buttons, and .flag stack
├── astro.config.mjs
├── firebase.json                          # Firebase Hosting config (serves dist/)
├── .firebaserc                            # Default Firebase project: igymweb
├── package.json
└── tsconfig.json
```

## Pages & Routing

- `/` — Landing page with movement overview, photo carousel, participant reflections, and an interactive MapLibre GL world map of chapters.
- `/about` — Mission, Earth Systems Approach values, and newsletter/stories teaser.
- `/mentors` — Profiles of I-GYM mentors.
- `/youth-leaders` — Directory of active chapters and student coordinators. Each chapter card links to its country page (`/<iso2>`) with a `var(--rust)` border highlight on hover.
- `/<iso2>` (`src/pages/[country].astro`) — Country-specific chapter pages generated at build time via `getStaticPaths()` using lowercase ISO 3166-1 alpha-2 codes (for example `/au`, `/ca`, `/in`, `/gb`, `/us`). Each page includes:
  - Chapter metadata tags (leader count, ISO code, coordinates)
  - **Chapter coordinators** list
  - **Chapter footprint** MapLibre GL map centered on the chapter's coordinates
  - Optional **Chapter showcase** (`chapter.custom`) for country-specific projects (used on `/ca` to embed the Canadian Chapter's *Geological Sites of Canada* D3 atlas, CSV dataset, and photo credits)
  - Previous/next chapter navigation
- `/events` — Event calendar and past highlights.
- `/get-involved` — Application form that validates input client-side and writes submissions to Firestore.

## Firestore Data & Static Generation

Firebase configuration lives in `src/lib/firebase.js`.

- **`Chapters` collection** (read in `src/lib/chapters.ts` and `src/pages/index.astro`):
  - Expected fields per document: `name` (string), `flag` (two-character regional indicator flag emoji, e.g. `"🇮🇳"`), `memberList` (array of leader name strings or `{ name, bio }` objects), `members` (number for map popups), `lat` (number), `lng` (number), and optional `code` (two-letter ISO override).
  - `flagToIsoCode()` in `src/lib/chapters.ts` derives the lowercase two-letter route slug from `flag` unless an explicit `code` is provided.
  - Because `astro.config.mjs` produces a static build (`output: "static"`), `Chapters` is queried **at build time** during `npm run build` (and per request during `npm run dev`). Updating `Chapters` in Firestore requires rebuilding and redeploying the site for production changes to take effect.
- **`Applications` collection** (written client-side in `src/pages/get-involved.astro`):
  - Stores `{ name, email, location, interest, message, timestamp }` on form submission.

## Adding Country Custom Content

Country pages support an optional `custom` section defined in `CHAPTER_CUSTOM_CONTENT` inside `src/lib/chapters.ts`, keyed by lowercase two-letter ISO code:

1. Place any standalone static site files or assets under `public/<iso2>/` (avoid creating a `public/<iso2>/index.html`, as Astro outputs the main country page to `dist/<iso2>/index.html`).
2. Add an entry to `CHAPTER_CUSTOM_CONTENT` in `src/lib/chapters.ts` with `eyebrow`, `title`, `description`, `links`, and an optional `embedUrl`.
3. If the country is not yet in Firestore `Chapters`, add a fallback entry in `src/lib/chapters.ts` (as done for `CANADA_FALLBACK`) until its Firestore document is created.

## Local Development & Build

Requires Node.js and npm.

```bash
npm install
npm run dev      # Starts dev server at http://localhost:4321
```

Build and preview the production bundle locally:

```bash
npm run build    # Outputs static site to dist/
npm run preview  # Serves dist/ locally
```

## Deployment

Firebase Hosting is configured in `firebase.json` (serving `dist/`) and `.firebaserc` (project `igymweb`).

- **Automatic CI/CD:**
  - Pull requests trigger `.github/workflows/firebase-hosting-pull-request.yml`, which runs `npm ci && npm run build` and deploys a preview channel.
  - Merges/pushes to `master` trigger `.github/workflows/firebase-hosting-merge.yml`, deploying to the `live` channel.
- **Manual Firebase CLI preview or deploy:**
  ```bash
  npm run build
  firebase hosting:channel:deploy <channel-name>   # preview channel
  firebase deploy --only hosting                  # production live channel
  ```

## Styling & Notes

- Design tokens (colors, `--font-display`, `--font-body`, `--font-mono`, `.flag`, `.card`, `.tag`, `.btn`) live in `src/styles/global.css`.
- Google Fonts (`Fraunces`, `Public Sans`, `IBM Plex Mono`, `Noto Color Emoji`) load from `https://fonts.googleapis.com` in `src/layouts/Layout.astro`.
