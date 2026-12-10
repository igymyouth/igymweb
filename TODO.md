# `igymweb` (`igymyouth/igymweb`) — SSR-Native & GeoHive-Native Refactor TODO

> Maintained at `igymweb/TODO.md` alongside [geohive/TODO.md](../geohive/TODO.md) and governed by [AGENTS.md](./AGENTS.md) / [../AGENTS.md](../AGENTS.md).
>
> **Goal:** Tidy up `igymweb` after the Milestone 5 Cloudflare Workers cutover so all GeoHive-backed pages, content, previews, and caching behave as a cohesive **SSR-native + GeoHive-native** architecture — without split-brain static/SSR staleness, legacy Firestore build coupling, or rate-limit waste.
>
> **Standing Execution Standard (Every Turn):** Always update `igymweb/TODO.md`, `igymweb/README.md` (when structure/routes/commands change), `../geohive/TODO.md` (when cross-repo contracts change), `../PROJECT_CONTEXT.md`, `../EXPANSION_CONTEXT.md`, and `src/pages/privacy.astro` (when data/privacy flows change), verify checks before code commits, and **git-commit repo changes in `igymweb/` every turn** (never committing secrets or pushing unless asked).

---

## Completed Baseline (Milestone 5 Cutover)
- [x] Switched `astro.config.mjs` to `output: "server"` with `@astrojs/cloudflare` (`imageService: "compile"`) and `wrangler.jsonc` (`ASSETS` + `nodejs_compat` + `GEOHIVE_API_BASE`).
- [x] Created `src/lib/geohive.ts` (`fetchGeoHiveChaptersBundle`, `fetchGeoHiveEvents`, `fetchGeoHiveMemberBySlug`, `fetchGeoHivePage`, `fetchGeoHiveConfig`, `resolveGeoHiveUrl`, `renderSafeMarkdown`).
- [x] Migrated `/[country]`, `/members/[slug]`, `/events`, `/events/outreach`, `/events/past`, and `/events/past/[slug]` to `prerender = false` with `s-maxage` + `stale-while-revalidate` (including `registration_required === 0` handling on `/events` so no-registration events show `No registration required` + `Details ↗`).
- [x] Added `src/middleware.ts` security headers, CSP (`https://geohive.i-gymyouth.org`), GeoHive `igymweb.redirects` `301`s, and `caches.default` edge caching (`X-Edge-Cache: HIT|MISS`).
- [x] Added Cloudflare Workers PR previews (`wrangler versions upload`) and production deploys in `.github/workflows/ci.yml` and retired Firebase Hosting & Google Sheets sync.

---

## Phase 1 — SSR Middleware, Edge Caching & Safe Draft Previews
- [ ] **Fix `src/middleware.ts` cache vs. config lookup order:**
  - Move `caches.default.match(cacheKey)` **before** `fetchGeoHiveConfig(runtimeEnv)` so edge-cached `HIT`s never block on a cold-isolate round-trip to `https://geohive.i-gymyouth.org/api/public/config`.
  - Evaluate `igymweb.redirects` on cache-miss (and rely on cache purge when adding a new redirect over an existing `200` path).
- [ ] **Optional Cloudflare Service Binding (`GEOHIVE`):**
  - Bind the `geohive` Worker in `wrangler.jsonc` (and `src/lib/geohive.ts`) so production SSR Worker-to-Worker calls bypass external DNS/TLS overhead, keeping `GEOHIVE_API_BASE` HTTP fallback for local dev, `wrangler dev`, and `tests/build.test.mjs`.
- [ ] **Signed SSR Draft Preview Mode (Rate-Limit Safe):**
  - Add HMAC verification (`PREVIEW_SIGNING_SECRET` shared with GeoHive) for `?preview=<token>` in `src/middleware.ts` / `src/lib/geohive.ts`.
  - Strip/ignore unsigned or expired `?preview=` tokens so unauthenticated traffic or bots cannot bypass `caches.default` or exhaust the shared `100k req/day` Worker quota.
  - On valid signed preview requests, bypass `caches.default`, return `Cache-Control: private, no-store`, and forward the signed preview context to GeoHive's draft feed (`?draft=1`).
- [ ] **Coordinated Cache Purge (Replacing Unnecessary CI Rebuilds):**
  - Add a debounced/explicit Cloudflare Zone Cache Purge call from GeoHive ("Publish Changes" button or 10–15s batched URL purge, staying well under Free plan's `5 req/min`, `100 URLs/call` cap) so CMS edits clear `i-gymyouth.org` edge caches immediately without running `geohive-deploy.yml`.

---

## Phase 2 — Eliminate Split-Brain Prerendering on GeoHive-Backed Pages
- [ ] **Precompute Country Outlines at Build Time (`src/scripts/country-outlines.ts`):**
  - Generate a lightweight static SVG path lookup module (e.g., `src/data/country-outlines.generated.json`) during build/prebuild from `countries.geojson`, `countries-detail.geojson`, and `outline-art.js` so `1.68 MB` of raw GeoJSON stays out of the Cloudflare Worker bundle when `/youth-leaders` becomes SSR.
- [ ] **Convert `/youth-leaders` (`src/pages/youth-leaders.astro`) to `prerender = false`:**
  - Pass `runtimeEnv` into `getChapters(runtimeEnv)` so chapter counts, tiles, flags, and `<dialog>` member rosters stay live with GeoHive D1 (`s-maxage=300`).
  - Read precomputed SVG outlines instead of importing raw GeoJSON at runtime.
- [ ] **Convert `/` (`src/pages/index.astro`) to `prerender = false`:**
  - Pass `runtimeEnv` into `getChapters(runtimeEnv)` so the `Members` (`100+`), `Chapters` counter, and 3D globe markers reflect live GeoHive changes (`s-maxage=300`).
  - Wire optional GeoHive overrides for hero/announcement banner (`igymweb.feature_flags.publicBannerText`), reflections, or home CMS copy (`cms_pages("home")`).
- [ ] **Convert `/about` (`src/pages/about.astro`) to `prerender = false`:**
  - Pass `runtimeEnv` into `fetchGeoHivePage("about", runtimeEnv)` (`s-maxage=300`).
  - Render GeoHive `cms_pages("about")` `body_md` / `sections_json` (Mission, Newsletter & Stories, Values, B2 media URLs) with current hardcoded copy as fallback.

---

## Phase 3 — Make Remaining Hardcoded Pages & Data GeoHive-Native
- [ ] **Migrate `I-GYM'25` & `I-GYM'26` into GeoHive `past_events`:**
  - Seed full structured records (`facts_json`, `sections_json` for day-by-day blocks and learning tracks, `aims_json`, `vision`) for `igym-2025` and `igym-2026` in GeoHive D1.
  - Extend `src/pages/events/past/[slug].astro` to render all `sections_json` block types cleanly (`p`, `list`, `note`, `questions`, `topics`).
  - Remove hardcoded `igym-2025`/`igym-2026` fallback entries in `src/pages/events/past/index.astro` and retire static `src/pages/events/past/igym-2025.astro` & `igym-2026.astro`.
- [ ] **Retire `src/data/outreach-local.ts` & Bundled Event Photos:**
  - Upload `src/media/events/outreach-1/*` and `src/media/events/outreach-2/*` to GeoHive Backblaze B2 (`/api/media/public/...`).
  - Verify both stories (`apurva-patil-jalgaon` and Chitradurga) are published identically in GeoHive `outreach_items`, then remove `src/data/outreach-local.ts` and `src/media/events/*` from `igymweb`.
- [ ] **Migrate `/i-gym-committee` (`src/pages/i-gym-committee.astro`) to GeoHive:**
  - Store Coordinator & Mentors profiles + B2 portraits in GeoHive (`cms_pages("i-gym-committee")` or a committee feed) and flip `i-gym-committee.astro` to `prerender = false` (`s-maxage=300`).
- [ ] **Surface GeoHive Feature Flags & Site Meta in `Layout.astro` / `Nav.astro` / `Footer.astro`:**
  - Render `igymweb.feature_flags.publicBannerText` (already typed in `src/lib/geohive.ts`) on SSR pages when set in GeoHive Configs.
  - Evaluate moving editable footer/social links or partner text into `igymweb.site_meta` config if non-code updates are desired.
- [ ] **Optional Dynamic CMS Pages Route (`/p/[slug]` or controlled slug list):**
  - Allow new `cms_pages` created in GeoHive's Normal Pages CMS panel to render on `i-gymyouth.org` without adding new `.astro` files (strictly guarding against collisions with `/[country]`, `/events`, `/about`, etc.).
- [ ] **Chapter Geo Maps Integration (Future, Paired with GeoHive Geo Maps Panel):**
  - Keep `/ca` `custom_html` served from GeoHive D1; as multi-chapter geological atlases are built in GeoHive, render structured GeoJSON/B2 layers directly inside `/[country].astro` via MapLibre GL instead of static `public/<iso2>/` bundles.

---

## Phase 4 — Retire Legacy Firestore & Static-Build Coupling
- [ ] **Remove Build-Time Firestore Fallback (`src/lib/chapters.ts` & CI):**
  - Remove `src/lib/firestore-rest.js` fallback and `FIREBASE_SERVICE_ACCOUNT` / `GOOGLE_APPLICATION_CREDENTIALS` reads from `getChapters()`, keeping `CANADA_FALLBACK` only if desired for catastrophic offline resilience.
  - Remove `FIREBASE_SERVICE_ACCOUNT_IGYMWEB` secret usage from `.github/workflows/ci.yml` and `geohive-deploy.yml`.
- [ ] **Decide Fate of `/get-involved` (`Applications` Drop-Box):**
  - **Option A (Keep Current Isolation):** Keep `/get-involved` writing to `igymweb` Firestore `Applications` (with App Check `ReCaptchaEnterpriseProvider`) and only wire page copy to GeoHive `cms_pages("get-involved")` via SSR.
  - **Option B (100% GeoHive-Native):** Move `/get-involved` submissions to a Turnstile-protected GeoHive API (`POST /api/public/applications` -> D1 + email notifications), then remove `firebase` client dependency, `src/lib/firebase.js`, `firestore.rules`, `firebase.json`, and `.firebaserc` from `igymweb`, and update `/privacy` on both sites.
- [ ] **Keep Intentionally Static (`prerender = true`) Where Appropriate:**
  - Keep `src/pages/404.astro` (`dist/client/404.html`) prerendered as the static asset fallback.
  - Decide whether `src/pages/privacy.astro` stays prerendered (versioned in Git) or loads `cms_pages("privacy")` via SSR (alongside `geohive/src/pages/privacy.astro`).

---

## Phase 5 — Tests, CI & Docs Cleanup
- [ ] **Update `tests/build.test.mjs` for Full SSR Coverage:**
  - Update `expectedPrerendered` once `/`, `/about`, `/youth-leaders`, `/i-gym-committee`, and `/events/past/igym-2025`+`2026` move off `dist/client/` static HTML.
  - Expand the `unstable_startWorker` + mock GeoHive server integration test to verify `/`, `/youth-leaders`, `/about`, `/i-gym-committee`, `/events/past/igym-2025`, `/events/past/igym-2026`, `caches.default` `HIT`/`MISS` order, and signed vs. unsigned `?preview=` enforcement.
- [ ] **Update CI & Documentation:**
  - Sync `igymweb/README.md`, `geohive/TODO.md`, `PROJECT_CONTEXT.md`, and `EXPANSION_CONTEXT.md` as each phase lands.
  - Keep `geohive-deploy.yml` scoped strictly to code/template/asset changes in `igymweb` (not CMS content updates).
