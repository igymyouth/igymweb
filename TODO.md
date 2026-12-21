# `igymweb` (`igymyouth/igymweb`) — SSR-Native & GeoHive-Native Refactor TODO

> Maintained at `igymweb/TODO.md` alongside [geohive/TODO.md](../geohive/TODO.md) and governed by [AGENTS.md](./AGENTS.md) / [../AGENTS.md](../AGENTS.md).
>
> **Goal:** Tidy up `igymweb` after the Milestone 5 Cloudflare Workers cutover so all GeoHive-backed pages, content, previews, and caching behave as a cohesive **SSR-native + GeoHive-native** architecture — without split-brain static/SSR staleness, legacy Firestore build coupling, or rate-limit waste.
>
> **Standing Execution Standard (Every Turn):** Always update `igymweb/TODO.md`, `igymweb/README.md` (when structure/routes/commands change), `../geohive/TODO.md` (when cross-repo contracts change), `../PROJECT_CONTEXT.md`, `../EXPANSION_CONTEXT.md`, and `src/pages/privacy.astro` (when data/privacy flows change), verify checks before code commits, and **git-commit repo changes in `igymweb/` every turn** (never committing secrets or pushing unless asked).

---

## Bio removed from Youth Leaders roster (2026-12-21, landed directly on master)

- [x] `/youth-leaders` chapter-dialog member cards no longer render `m.bio` (the `{m.bio && <p class="member-bio">…}` line, its `.member-bio` CSS, and the stale optional-bio comment in `src/pages/youth-leaders.astro` removed). Display-only: the feed/`ChapterMember.bio` mapping stays, so bios still render where they belong — each leader's `/members/<slug>` page (and the `/[country]` roster). Mock chapter member in `tests/build.test.mjs` now carries a bio and the SSR youth-leaders assertion checks it (and `member-bio`) is absent from the page. Cherry-picked onto a clean checkout of `origin/master` (`47e73ca`) so it lands independently of PR #28, which is left untouched. Verified: cf-typegen, lint (style + check 0 errors + tsc), build green, `npm test` 10/10.

---

## Full safe Markdown for member bios (2026-12-20, branch `feat/full-markdown-parsing`, PR #35)

- [x] `src/lib/geohive.ts` `renderSafeMarkdown` upgraded from the line-only parser (only `##`/`###`/`-` lists; `**bold**`/links/`#`/quotes/code showed literally on `/members/[slug]`) to the shared escape-first full renderer (mirrored in geohive `formatSimpleMarkdown` + geolinks copy): ATX/setext headings with the historical demotion (`#`→h2, `##`→h3, `###`→h4, so existing bios/CMS bodies render unchanged), fenced code, blockquotes, hr, GFM tables, nested ordered/unordered/task lists, hard breaks, inline code/emphasis/strikethrough/links/images/autolinks. Raw HTML stays escaped text; link/image targets resolve only via `resolveGeoHiveUrl` (http/https or safe relative, `/api/…` pinned to GeoHive), unsafe schemes stay literal. Markdown images are emitted as `<img>` but remain subject to the existing CSP `img-src` host allowlist (no CSP change). Member-page prose CSS added in `src/pages/members/[slug].astro` (`.bio-md` headings/lists/quotes/code/tables/links). Applies to every `renderSafeMarkdown` consumer (member bios, CMS pages, past events, outreach stories, about).
- [x] Tests: mock member bio now exercises strong/code/link/list rendering (asserted in the Workerd SSR suite); hostile member assertions extended (escaped `<script>`/`<img onerror>` text, no `javascript:` href/src). igymweb 10/10. Cross-repo: geohive prod member `in-tdivyajyotis` was reset to its default slug `in-tripathy-divyajyoti-senapati` with test `bio_md` cleared (see `../geohive/TODO.md`); new slug verified live 200.

## Youth leader pages + outreach planner (2026-12-17, merged via PR #33)
- [x] Consumes GeoHive's new public fields (GeoHive branch `feat/leader-pages-outreach`, migration `0023`): `GeoHivePublicMember.outreach {upcoming, stories}`, `upcomingOutreach` in the chapters bundle, and `leader_slug`/`leader_name` on outreach items (`src/lib/geohive.ts`, all optional so older GeoHive responses still render).
- [x] `/members/<slug>`: new **Outreach led** section (upcoming list + story cards linking to `/events/outreach#<slug>`; images pass the same CSP host check as portraits). Leaders' self-uploaded portraits are GeoHive-hosted, so they render under the existing CSP.
- [x] `/events/outreach`: **Coming up** list above the stories; story bylines link to the credited leader's page.
- [x] Privacy §6 updated (coordinator review; what upcoming outreach shows publicly). Mock GeoHive server + assertions extended; `npm test` 10/10.
- [x] GeoHive side is live (GeoHive PR #3 merged 2026-12-19, migration `0023` applied by CI). This PR (#33) can merge now.

---

## Outreach: site-kept stories alongside GeoHive (2026-12-14)
- [x] Restored `src/data/outreach-local.ts` so outreach stories can be added from this repo as well as from the GeoHive CMS. `/events/outreach` merges GeoHive's published stories with the local ones (GeoHive wins on a matching slug), sorted by `sort_order`. This partly reverses `4cf79a8`, at the user's request.
- [x] First local story: *EARTH EDIT – Session 1: Icebreaker* (text as written by the chapter) (`earth-edit-fergusson-college`, chapter `in`, `sort_order` 0, 6 photos from GeoHive B2 public media). The SSR test asserts that it renders before the GeoHive stories.
- [x] Fixed PR previews: every `pr-<N>-igymweb…workers.dev` link returned Cloudflare error 1042 after the custom-domain `routes` entry (`6256826`) reached production with the PR #29 merge. `wrangler.jsonc` now sets `workers_dev: false` + `preview_urls: true`; previews come back after the next production deploy (merge to `master`).
- [x] EARTH EDIT layout now matches the Chitradurga story. The group photo is the lead and four landscape photos sit in an equal-size 2×2 `wide` grid with corrected captions. The portrait photo is left out because it can't match the others' size without heavy cropping. `.steps` uses one column per step (max 4, `--step-cols`), so 4 steps fit in one row.
- [ ] Optional: copy the story into GeoHive's CMS later. The GeoHive copy then replaces the local one automatically, and the local entry can be deleted.

---

## Tooling & CI (2026-12-10)
- [x] Added repo-local zero-dependency style/hygiene lint (`scripts/lint.mjs`) with `npm run lint:style` / `npm run lint` scripts, plus `.editorconfig` + `.prettierrc.json`.
- [x] Wired `npm run lint:style` into `.github/workflows/ci.yml` and `.github/workflows/geohive-deploy.yml` ahead of `cf-typegen`/`check`/`typecheck`/`build`/`test`.

---

## Completed Baseline (Milestone 5 Cutover)
- [x] Switched `astro.config.mjs` to `output: "server"` with `@astrojs/cloudflare` (`imageService: "compile"`) and `wrangler.jsonc` (`ASSETS` + `nodejs_compat` + `GEOHIVE_API_BASE`).
- [x] Created `src/lib/geohive.ts` (`fetchGeoHiveChaptersBundle`, `fetchGeoHiveEvents`, `fetchGeoHiveMemberBySlug`, `fetchGeoHivePage`, `fetchGeoHiveConfig`, `resolveGeoHiveUrl`, `renderSafeMarkdown`).
- [x] Migrated `/[country]`, `/members/[slug]`, `/events`, `/events/outreach`, `/events/past`, and `/events/past/[slug]` to `prerender = false` with `s-maxage` + `stale-while-revalidate` (including `registration_required === 0` handling on `/events` so no-registration events show `No registration required` + `Details ↗`).
- [x] Added `src/middleware.ts` security headers, CSP (`https://geohive.i-gymyouth.org`), GeoHive `igymweb.redirects` `301`s, and `caches.default` edge caching (`X-Edge-Cache: HIT|MISS`).
- [x] Added Cloudflare Workers PR previews (`wrangler versions upload`) and production deploys in `.github/workflows/ci.yml` and retired Firebase Hosting & Google Sheets sync.

---

## Current Project State & Known Gaps (2026-12-10)
- **Production Status:** Live on `https://i-gymyouth.org` (Cloudflare Workers Hybrid SSR + `ASSETS`; PR #22 merged 2026-12-11 as `9c98344`, CI run `48843056619` success, new Youth Leaders geo-features verified live; PR #23 merged the CI fail-loud config step 2026-12-12 as `7dceb89`, post-merge CI `48929042962` success).
- **Known Gaps / Half-Finished Work:**
  - ~~`src/middleware.ts` calls `fetchGeoHiveConfig(runtimeEnv)` before `caches.default.match(cacheKey)`~~ **Fixed 2026-12-11:** cache is consulted first (pathname-only keys), redirects/config evaluate on MISS only.
  - Core pages (`/`, `/youth-leaders`, `/about`, `/i-gym-committee`) and `igym-2025`/`igym-2026` + `src/data/outreach-local.ts` are still prerendered/hardcoded instead of SSR-native + GeoHive-native, so GeoHive CMS edits to those pages require a rebuild until migrated.
  - `src/pages/events/index.astro` now handles `registration_required === 0` (`No registration required` + `Details ↗`), paired with GeoHive migration `0014_event_registration_toggle.sql`.
- **Recommended Next Steps (In Order):**
  1. ~~Reorder `caches.default.match()` before `fetchGeoHiveConfig()`~~ Done 2026-12-11.
  2. Add optional `GEOHIVE` Service Binding in `wrangler.jsonc` & `src/lib/geohive.ts`.
  3. Add signed SSR draft preview verification (`PREVIEW_SIGNING_SECRET`) in `src/middleware.ts` & `src/lib/geohive.ts`.
  4. Precompute country outlines (`src/scripts/country-outlines.ts`) and convert `/youth-leaders`, `/`, `/about` to `prerender = false`.
  5. Migrate `igym-2025`/`2026`, `src/data/outreach-local.ts`, and `/i-gym-committee` to GeoHive D1/B2, then retire `src/lib/firestore-rest.js` build fallbacks.

## Chapter Atlases (2026-12-13)

- [x] **Sri Lanka atlas (`/lk`):** `public/lk/geological-sites-of-sri-lanka.html` (+ CSV, photo credits) and `public/scripts/lk-atlas-app.js`, generated from the Canada atlas page/app: 42 sites (5 fossil, 7 rocks & minerals, 28 landforms, 2 museums) in all 9 provinces, Natural Earth admin-1 districts dissolved to provinces, India context, Transverse Mercator. Shown on `/lk` via `SHOWCASE_FALLBACK_HTML.lk` in `src/lib/chapters.ts` (GeoHive `custom_html` still wins when set); `/lk/*` gets the same cdnjs-scoped CSP as `/ca/*` in `public/_headers`, asserted in `tests/build.test.mjs`. Build tooling and sources live outside the repo in `D:\igym\chapter-atlas\` (`_src/build_atlas.py`, `basemap.py`, `photos.py`; `lk/data/*.json`).
- [x] **Sri Lanka atlas photos (2026-12-14):** 68 of 69 WebP files uploaded to GeoHive media (Public, chapter scope `sl`) and wired in from `chapter-atlas/lk/links.txt`: 31 site photos + 5 highlight images. `build_atlas.py` now skips (with a warning) any site whose uploaded link is missing.
- [x] **Sri Lanka: Ritigala photo (2026-12-14):** uploaded and wired in; Sri Lanka now has all 32 picked photos.
- [x] **Austria atlas (`/at`, 2026-12-14):** `public/at/geological-sites-of-austria.html` (+ CSV, photo credits) and `public/scripts/at-atlas-app.js`: 63 sites from the chapter's list (6 fossil, 18 rocks & minerals, 38 landforms, 1 geopark) in all 9 federal states, Lambert Conformal Conic, 8 neighbouring countries. "Vienna Basin" (listed under both Lower Austria and Vienna) appears once, under Lower Austria; "Geopark Tirol" was left out because no such geopark could be verified (Austria's UNESCO geoparks are Eisenwurzen, Karawanken, Carnic Alps and Erz der Alpen). `SHOWCASE_FALLBACK_HTML.at`, `/at/*` CSP block, test coverage.
- [x] **Australia atlas (`/au`, 2026-12-14):** `public/au/geological-sites-of-australia.html` (+ CSV, photo credits) and `public/scripts/au-atlas-app.js`: 79 sites from the chapter's list (8 fossil, 23 rocks & minerals, 48 landforms) in all 6 states and 2 mainland territories (Jervis Bay and Macquarie Island dropped from the basemap), Albers Equal Area. `SHOWCASE_FALLBACK_HTML.au`, `/au/*` CSP block, test coverage.
- [x] **Austria / Australia atlas photos (2026-12-14):** all files uploaded to GeoHive media (Austria 123, Australia 143; Public) and wired in from `chapter-atlas/{at,au}/links.txt`: Austria 59 site photos + 5 highlights, Australia 69 site photos + 5 highlights. Sites without a suitable free photo (Austria 4, Australia 10) ship without one.
- [x] **Atlas hover card (2026-12-15, PR #32):** the map tooltip photo now spans the full card width (min 168px, 96px tall, full-size `src` instead of the 120px square thumb), so the margins are even on both sides; text stays on one line (`nowrap`). Applied to all six atlases (ca, lk, at, au, de, fr) and their apps.
- [x] **Germany atlas (`/de`, 2026-12-15):** `public/de/geological-sites-of-germany.html` (+ CSV, photo credits) and `public/scripts/de-atlas-app.js`: 45 sites researched from Wikipedia (8 fossil, 8 rocks & minerals, 24 landforms, 5 museums) in 14 of 16 states, Lambert Conformal Conic, 45 photos + 5 highlights from GeoHive media. `SHOWCASE_FALLBACK_HTML.de`, `/de/*` CSP block, test coverage.
- [x] **France atlas (`/fr`, 2026-12-15):** `public/fr/geological-sites-of-france.html` (+ CSV, photo credits) and `public/scripts/fr-atlas-app.js`: 41 sites researched from Wikipedia (9 fossil, 10 rocks & minerals, 19 landforms, 3 museums) in all 13 metropolitan regions (overseas regions not mapped), Lambert Conformal Conic, 40 photos + 5 highlights. `SHOWCASE_FALLBACK_HTML.fr`, `/fr/*` CSP block, test coverage.
- [x] **Missing atlas photos filled (2026-12-15):** Sri Lanka +5 (37 of 42), Austria +3 (62 of 63), Australia +6 (75 of 79). The remaining 10 sites have no free photo on Wikimedia Commons that actually shows the site.
- [x] **More atlas photos (2026-12-15, PR #32):** Plagne Dinosaur Trackway (France, now 41 of 41), Laura Basin (Split Rock Quinkan rock art) and Georgetown Inlier (Merry Widow Mine, Kidston, 1909) (Australia, now 77 of 79). 8 sites still have no free photo that shows the place: Sri Lanka Belilena Cave, Tabbowa, Eppawala, Bar Reef, Ratnapura museum; Austria Schlier Region; Australia Murchison Goldfields, Glen Innes. Chapter members' own photos would fill these.
- [ ] **Remaining chapter atlases:** Italy, Spain, UK, Czech Republic, Hungary next; then Brazil, Chile, Estonia, Finland, Indonesia, Lithuania, Malaysia, Mongolia, North Macedonia, Romania, Singapore, USA. India, China, Hong Kong, Israel, Iran, South Korea and Belarus wait for a decision on how disputed borders are drawn (Natural Earth default view).
- [ ] Further chapters: reuse the same pipeline per country (sites research, `basemap.py` ISO code + province mapping, `config.json`).
- [ ] PR #28 (common GeoMap with a Canada exception) may need the same exception for `lk`, `at` and `au`.

## Recently Completed (2026-12-12 remediation — merged via PR #23)

- [x] **CI fail-loud configuration step (branch `fix/ci-fail-loud-config`, commit `07e63d7`; PR #23 merged 2026-12-12 as `7dceb89`, CI `48929042962` success):** `ci.yml` now asserts required configuration before building — on deploy-capable events (push to `master` / `workflow_dispatch`) a missing `CLOUDFLARE_API_TOKEN`, missing `PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` variable, or (for GeoHive dispatches) missing `GEOHIVE_DEPLOY_TOKEN` fails the job instead of reporting a green `verify_and_deploy` that silently never deployed / ships a dead `/get-involved` form. PR events warn only (fork PRs have no secret access). Verified locally: `cf-typegen`, lint/style + `astro check` 0 errors + `tsc`, build, test `10/10`. Audit: `../AUDIT_2026-12-12.md` igymweb H-2/H-3.
- [x] **Residual polish (2026-12-12):** prod custom-domain route declared in `wrangler.jsonc` (IaC); stale merged branches deleted locally and on origin (`Event`, `chore/dual-license`, `newsletter-stories`, `style/nav-footer-cosmetics` — all verified ancestors of `master`); `.dev.vars` gitignored.

## Recently Completed (2026-12-11)

- [x] **PR #22 (`newsletter-stories`) merge conflicts resolved (merge commit `b946515`):** merged `origin/master` (`c48326a`, 13 commits since fork point `8daada18`) into the PR branch. Only 2 files conflicted: `src/pages/about.astro` (union of master's GeoHive CMS overlay — `renderSafeMarkdown`/`cmsSections`/`hasCmsOverlay` — with PR's Traverse/FieldGallery/live chapter figures; kept PR's `id="mission"` + stone background; CSS keeps both `.cms-overlay*` and `.intro-actions`, dropping PR-removed `.coming-soon` rules) and `src/pages/youth-leaders.astro` (dropped master-removed `enrichChapterMembers` in favour of `c.members`; unioned imports keeping master's `isCspAllowedPhotoUrl` + PR's `countryPin`/`countryContext`/photo data). `src/layouts/Layout.astro` + `src/pages/index.astro` auto-merged cleanly. Verified: `cf-typegen`, `lint` (style + `astro check` 0 errors + `tsc`), `build`, `test` 10/10.
- [x] **Hardening pass (committed `922008f`): CI/CSP/cache/SEO/a11y fixes.** `ci.yml` manual-dispatch deploy pinned to `master` (`workflow_dispatch` arm now also requires `github.ref == 'refs/heads/master'`, deploy step `id: deploy`, GeoHive callback reports `succeeded` only on `steps.deploy.outcome == 'success'`); CSP removes cdnjs from the main policy (middleware + `public/_headers` `/*`, still exactly equal) with a scoped `/ca/*` `_headers` block allowing cdnjs for the Canada atlas document, GeoHive added to `frame-src`, HSTS added everywhere; cold-cache outage responses are `private, no-store` (`fetchGeoHiveEvents` returns `null` on failure vs `[]` on legit-empty; `/events`, `/[country]`, `/events/outreach`); privacy page corrected (Cloudflare Workers hosting, GeoHive + cdnjs providers, softened analytics claim, App Check storage disclosure, Firestore retention-until-triaged/archived wording); App Check fails closed when the site key is unset; `/CA` → `/ca` 301 before cache lookup with `cleanPath` cache keys; canonical/OpenGraph/Twitter tags, `public/robots.txt`, SSR `/sitemap.xml`; a11y (map `role="img"`, reduced-motion Swiper gating, described get-involved field errors, `method="post"`); member-photo CSP host gate; known-extension static heuristic; 200-entry `memCache` cap; sanitizer `id` attr removed (mirror of geohive fix); dead code removed (`fetchGeoHiveMembersByChapter`, `enrichChapterMembers`, `MemberExtra`, `measurementId`) + `encodeURIComponent` on dynamic href slugs/codes; client bundle budgets in the worker-bundle test (countries.geojson asset < 1.8 MB, `dist/client` JS < 3 MB). Suite 10/10.
- [x] **Static past-event pages retired (2026-12-12):** igym-2025/2026 seeded into GeoHive `past_events` (`pst_40e27c7ad62a4e75`, `pst_cefc0df2c737464d`), past-event renderer extended for block types, static pages + index fallbacks deleted. (Original blocker note:) live `GET https://geohive.i-gymyouth.org/api/public/chapters` returns `pastEvents: []` — `igym-2025`/`igym-2026` are not published in GeoHive with sections/facts, so `src/pages/events/past/igym-2025.astro` & `igym-2026.astro` and the hardcoded fallbacks in `past/index.astro` are retained. Delete them only once both slugs exist in prod with substantive sections/facts. (`/about` overlay now renders `cms_pages` `body_md`/`sections_json` when present, hardcoded copy otherwise.)
- [x] **Audit Critical C-1 fixed (committed `6bd4ca8`):** GeoHive `custom_html` is sanitized at the igymweb render sink with a dependency-free allowlist sanitizer ([html-sanitize.ts](src/lib/html-sanitize.ts), mirrored from `geohive/src/lib/html-sanitize.ts` — keep in sync) applied in [chapters.ts](src/lib/chapters.ts) `fromGeoHiveChapter()` before `set:html` on `/[country]`. Defense in depth alongside GeoHive write-time/feed sanitization, so pre-fix DB rows cannot reach the page raw; the Canada fallback/showcase markup is preserved. The Workerd suite now seeds a hostile chapter (`hx`: script, `onerror`, `javascript:` href, off-origin iframe, svg `onload`) and asserts payloads are stripped while benign links/iframe/text survive. A **case-by-case JS allowlist** (chapter-scoped entries in [html-sanitize.ts](src/lib/html-sanitize.ts), seeded with `ca` → D3 7.9.0 cdnjs exact URL) is honored at this render sink: the Workerd suite asserts the D3 script renders on `/ca` and is stripped on `/hx`. Suite now 10/10 after the coverage expansion below.
- [x] **Audit Highs H-2/H-3 fixed (committed `4b0b68d`): attested-patch deploy workflow retired.** `.github/workflows/geohive-deploy.yml` (which applied GeoHive-supplied patches with `contents: write` and held a publish lock) had zero runs ever — `ci.yml` already deploys on every push to `master`. Deleted it; [ci.yml](.github/workflows/ci.yml) now also triggers on `workflow_dispatch` (GeoHive sends `job_id`/author inputs when an operator clicks Dispatch Build; only `ci.yml` on `master` is dispatchable from GeoHive) and reports completion back to GeoHive's `/api/deploy/callback` (secret-gated, `jq`-built JSON) so job tracking/coalescing still work. Permissions stay `contents: read`. No patch path remains.
- [x] **Audit Highs H-4/H-6 fixed (committed `80abe45`): URL resolver hardening + cache-busting closed.** [geohive.ts](src/lib/geohive.ts) `resolveGeoHiveUrl()` now rejects backslash/control relative forms (`/\evil.example`, `/<TAB>/evil.example`), pins `/api/…` to the GeoHive origin, and returns only path+query+fragment for same-origin relatives; member profile links ([members/[slug].astro](src/pages/members/%5Bslug%5D.astro)) go through the same resolver (M-1 defense in depth). [middleware.ts](src/middleware.ts) cache keys are pathname-only (no SSR page reads query params; signed previews must be verified explicitly before any bypass), the edge cache is consulted before the GeoHive config fetch, and 301s carry security headers + origin-checked targets.
- [x] **Test coverage expansion:** hostile member payloads (escaped markdown, `javascript:` photo/links dropped), cache HIT + query-bust HIT, security headers on 301/SSR/HIT paths, unknown member/past-event 404s, `/mentors` 301, `/CA` canonical 200, GeoHive-down edge-cache behavior, worker-bundle GeoJSON-absence + <2 MB budget test, firestore.rules invalid-phone regex rejects, and exact middleware↔`_headers` CSP equality. Suite 10/10.

---

## Planned Next (2026-12-11, next turn)

- [x] **Migrate all igymweb raster media to GeoHive B2 public media (merged via PR #22).** Inventory (271 files / 32.27 MB incl. `public/`): legacy `src/media` root 12 files / 3.60 MB (img1–8, image 99, logos), `src/media/events` 30 / 7.98 MB, `src/media/mentors` 3 / 0.90 MB; PR #22 additions `stories-gallery` 23 / 6.79 MB, `feature-photos` 30 / 4.35 MB, `country-outlines` 20 PNG / 0.44 MB; `public/ca/photos` 151 / 8.12 MB. (`public/*.svg` are text and stay.) Requires an authenticated GeoHive Core Admin session supplied via a local untracked file/env (never chat/git/logs): optimize derivatives per display size, upload with `PUT /api/media/upload?visibility=public` scope `global` (D1 `media_assets` row is mandatory — B2-console-only uploads 404 at `/api/media/public/*`), trace country outlines PNG→SVG, replace globs/`Image` imports with `resolveGeoHiveUrl()` manifest URLs, `git rm` binaries, update folder READMEs, add a lint guard against new binaries. CSP (`geohive.i-gymyouth.org` img-src in middleware + `_headers`) and `/privacy` already cover GeoHive media — no legal-text change expected. **Done 2026-12-11 on `newsletter-stories`:** 269 derivatives generated with sharp (32.18 MB → 16.14 MB; per-group specs in the PR comment), uploaded via `PUT /api/media/upload` (public/global; diagnostic test asset deleted via API), consumers rewired to `src/data/*-media` manifests + `resolveGeoHiveUrl()` (`FieldGallery`, `youth-leaders`, `outreach-local` + page fallback dimensions, `index`, `about`, `i-gym-committee` + `Traverse` photo type generalised, `Nav`, `Footer`), Canada HTML's 151 `photos/` refs rewritten to absolute B2 URLs, all binaries `git rm`'d, `scripts/lint.mjs` now rejects raster binaries under `src/media/` + `public/ca/photos/`. Verified: lint/check/typecheck/build/**test 10/10**; built HTML references only B2 media (0 local `_astro` images on migrated pages). Noted: GeoHive worker→B2 streaming PUT failed at ~700 KB but passed at 375 KB — keep derivatives <~350 KB. Remaining `src/media` content is text only (`projections.json`, folder READMEs).
  - _Touches:_ `src/data/outreach-local.ts`, `src/components/FieldGallery.astro`, `src/pages/youth-leaders.astro`, `src/pages/index.astro`, `src/pages/about.astro`, `src/pages/i-gym-committee.astro`, `src/pages/[country].astro` (`/ca` photo usage), `src/components/Nav.astro`, `src/components/Footer.astro`, `scripts/lint.mjs`, `tests/build.test.mjs`, media folder READMEs.
- [x] **CI conflict handling decided (2026-12-11): leave `ci.yml` as-is** — no PR-conflict watcher, no auto `update-branch` (rejected: `GITHUB_TOKEN` merge commits don't trigger CI and auto-update needs `contents: write`). Accepted model: `pull_request` CI tests the merge commit while the branch is current; a stale-but-textually-clean PR merged anyway is caught by the post-merge `push`→`master` CI run, which fails before the deploy step (broken code never reaches Cloudflare, but lands on `master` until fixed). Superseded same day: ruleset **29237421** ("master - PR required + CI gate", active, bypass empty) now enforces PR-required (0 approvals), `verify_and_deploy` required, strict up-to-date, deletion + non-fast-forward blocked on `master` — stale merges are blocked pre-merge by GitHub itself. Workflow consequence (documented in `igymweb/AGENTS.md` + root `AGENTS.md`): never commit/push directly to `master`; branch → PR → green + up-to-date → merge. (If the CI job is ever renamed, update the ruleset context.)

---

## Recently Completed (2026-12-10)
- [x] **`/events` external-registration CTA coverage:** the Workerd SSR test now seeds an `external`-mode event and asserts `/events` links straight to the partner URL (`href="https://example.org/register"`), alongside the `registration_required=0` assertion. `9/9` tests passing.
- [x] **Workerd cache-isolation fix in `tests/build.test.mjs`:** the suite reused Wrangler's default persist directory, so `caches.default` could serve a page rendered against a previous run's mock GeoHive port (observed as a stale `127.0.0.1:<old-port>` media URL). It now boots Workerd with a unique `.astro/wrangler-test-<timestamp>` `dev.persist` directory and deletes it in `finally`, matching `geolinks/tests/build.test.mjs`.

---

## Phase 1 — SSR Middleware, Edge Caching & Safe Draft Previews
- [x] **Fix `src/middleware.ts` cache vs. config lookup order:** (done 2026-12-11 — cache first, redirects on MISS, pathname-only keys)
  - *Touches:* `igymweb/src/middleware.ts`, `igymweb/tests/build.test.mjs`
  - Move `caches.default.match(cacheKey)` **before** `fetchGeoHiveConfig(runtimeEnv)` so edge-cached `HIT`s never block on a cold-isolate round-trip to `https://geohive.i-gymyouth.org/api/public/config`.
  - Evaluate `igymweb.redirects` on cache-miss (and rely on cache purge when adding a new redirect over an existing `200` path).
- [x] **Cloudflare Service Binding (`GEOHIVE`) — done 2026-12-12:**
  - *Touches:* `igymweb/wrangler.jsonc`, `igymweb/src/lib/geohive.ts`, `igymweb/src/lib/cf-env.ts`
  - Bind the `geohive` Worker in `wrangler.jsonc` (and `src/lib/geohive.ts`) so production SSR Worker-to-Worker calls bypass external DNS/TLS overhead, keeping `GEOHIVE_API_BASE` HTTP fallback for local dev, `wrangler dev`, and `tests/build.test.mjs`.
- [x] **Signed SSR Draft Preview Mode (Rate-Limit Safe) — done 2026-12-12:**
  - *Touches:* `igymweb/src/middleware.ts`, `igymweb/src/lib/geohive.ts`, `igymweb/tests/build.test.mjs`
  - Add HMAC verification (`PREVIEW_SIGNING_SECRET` shared with GeoHive) for `?preview=<token>` in `src/middleware.ts` / `src/lib/geohive.ts`.
  - Strip/ignore unsigned or expired `?preview=` tokens so unauthenticated traffic or bots cannot bypass `caches.default` or exhaust the shared `100k req/day` Worker quota.
  - On valid signed preview requests, bypass `caches.default`, return `Cache-Control: private, no-store`, and forward the signed preview context to GeoHive's draft feed (`?draft=1`).
- [x] **Coordinated Cache Purge (Replacing Unnecessary CI Rebuilds) — done 2026-12-12 (debounced Zone purge from GeoHive mutations; `CF_PURGE_API_TOKEN` provisioning is the remaining operator step, purge no-ops until set):**
  - *Touches:* `geohive/src/pages/api/cms/*`, `geohive/src/components/ChaptersPanel.tsx`, `geohive/wrangler.jsonc`
  - Add a debounced/explicit Cloudflare Zone Cache Purge call from GeoHive ("Publish Changes" button or 10–15s batched URL purge, staying well under Free plan's `5 req/min`, `100 URLs/call` cap) so CMS edits clear `i-gymyouth.org` edge caches immediately without a rebuild/redeploy.
  - *Follow-up 2026-12-20 (GeoHive-side fix, `geohive/src/middleware.ts` + `cf-purge.ts`, local/unpushed at time of writing):* member slug renames via the self-service profile editor (`PUT /api/members/me`) queued no purge at all, and Member Sheet renames (`PATCH /api/chapters/<code>/members`) never prefetched the old slug — so the `/youth-leaders` roster kept linking to the old `/members/<slug>` until TTL expiry. Both paths now purge `/`, `/<code>`, `/youth-leaders` plus new/old member URLs (`igymwebMemberPurgeUrls`). No igymweb code change: `youth-leaders.astro` already renders from the live feed's `memberList[].slug`.

---

## Phase 2 — Eliminate Split-Brain Prerendering on GeoHive-Backed Pages
- [x] **Country outlines without bundling GeoJSON — done 2026-12-12 via runtime ASSETS loading** (supersedes the generated-JSON plan; Worker bundle stays GeoJSON-free):
  - *Touches:* `igymweb/src/scripts/country-outlines.ts`, `igymweb/package.json`, `igymweb/src/data/country-outlines.generated.json`
  - Generate a lightweight static SVG path lookup module (e.g., `src/data/country-outlines.generated.json`) during build/prebuild from `countries.geojson`, `countries-detail.geojson`, and `outline-art.js` so `1.68 MB` of raw GeoJSON stays out of the Cloudflare Worker bundle when `/youth-leaders` becomes SSR.
- [x] **Convert `/youth-leaders` (`src/pages/youth-leaders.astro`) to `prerender = false` — done 2026-12-12:**
  - *Touches:* `igymweb/src/pages/youth-leaders.astro`, `igymweb/src/lib/chapters.ts`
  - Pass `runtimeEnv` into `getChapters(runtimeEnv)` so chapter counts, tiles, flags, and `<dialog>` member rosters stay live with GeoHive D1 (`s-maxage=300`).
  - Read precomputed SVG outlines instead of importing raw GeoJSON at runtime.
- [x] **Convert `/` (`src/pages/index.astro`) to `prerender = false` — done 2026-12-12:**
  - *Touches:* `igymweb/src/pages/index.astro`, `igymweb/src/lib/chapters.ts`, `igymweb/src/lib/geohive.ts`
  - Pass `runtimeEnv` into `getChapters(runtimeEnv)` so the `Members` (`100+`), `Chapters` counter, and 3D globe markers reflect live GeoHive changes (`s-maxage=300`).
  - Wire optional GeoHive overrides for hero/announcement banner (`igymweb.feature_flags.publicBannerText`), reflections, or home CMS copy (`cms_pages("home")`).
- [x] **Convert `/about` (`src/pages/about.astro`) to `prerender = false` — done 2026-12-12 (CMS overlay + signed-preview support):**
  - *Touches:* `igymweb/src/pages/about.astro`, `igymweb/src/lib/geohive.ts`
  - Pass `runtimeEnv` into `fetchGeoHivePage("about", runtimeEnv)` (`s-maxage=300`).
  - Render GeoHive `cms_pages("about")` `body_md` / `sections_json` (Mission, Newsletter & Stories, Values, B2 media URLs) with current hardcoded copy as fallback.

---

## Phase 3 — Make Remaining Hardcoded Pages & Data GeoHive-Native
- [x] **Migrate `I-GYM'25` & `I-GYM'26` into GeoHive `past_events` — done 2026-12-12 (seeded from static pages; renderer supports p/list/note/questions/topics blocks):**
  - *Touches:* `igymweb/src/pages/events/past/[slug].astro`, `igymweb/src/pages/events/past/index.astro`, `igymweb/src/pages/events/past/igym-2025.astro`, `igymweb/src/pages/events/past/igym-2026.astro`
  - Seed full structured records (`facts_json`, `sections_json` for day-by-day blocks and learning tracks, `aims_json`, `vision`) for `igym-2025` and `igym-2026` in GeoHive D1.
  - Extend `src/pages/events/past/[slug].astro` to render all `sections_json` block types cleanly (`p`, `list`, `note`, `questions`, `topics`).
  - Remove hardcoded `igym-2025`/`igym-2026` fallback entries in `src/pages/events/past/index.astro` and retire static `src/pages/events/past/igym-2025.astro` & `igym-2026.astro`.
- [x] **Retire `src/data/outreach-local.ts` — done 2026-12-12 (both stories seeded into GeoHive `outreach_items`; local data + merge removed):**
  - *Touches:* `igymweb/src/data/outreach-local.ts`, `igymweb/src/pages/events/outreach.astro`, `igymweb/src/media/events/*`
  - Upload `src/media/events/outreach-1/*` and `src/media/events/outreach-2/*` to GeoHive Backblaze B2 (`/api/media/public/...`).
  - Verify both stories (`apurva-patil-jalgaon` and Chitradurga) are published identically in GeoHive `outreach_items`, then remove `src/data/outreach-local.ts` and `src/media/events/*` from `igymweb`.
- [x] **Migrate `/i-gym-committee` (`src/pages/i-gym-committee.astro`) to GeoHive — done 2026-12-12 (cms_pages seed + SSR render with hardcoded fallback):**
  - *Touches:* `igymweb/src/pages/i-gym-committee.astro`, `igymweb/src/lib/geohive.ts`
  - Store Coordinator & Mentors profiles + B2 portraits in GeoHive (`cms_pages("i-gym-committee")` or a committee feed) and flip `i-gym-committee.astro` to `prerender = false` (`s-maxage=300`).
- [x] **Surface GeoHive Feature Flags in `Layout.astro` — done 2026-12-12** (publicBannerText banner via middleware locals; footer/social site-meta evaluation deferred):
  - *Touches:* `igymweb/src/layouts/Layout.astro`, `igymweb/src/components/Nav.astro`, `igymweb/src/components/Footer.astro`
  - Render `igymweb.feature_flags.publicBannerText` (already typed in `src/lib/geohive.ts`) on SSR pages when set in GeoHive Configs.
  - Evaluate moving editable footer/social links or partner text into `igymweb.site_meta` config if non-code updates are desired.
- [x] **Dynamic CMS Pages Route (`/p/[slug]`) — done 2026-12-12 (ships with signed previews):**
  - *Touches:* `igymweb/src/pages/p/[slug].astro`, `igymweb/src/lib/geohive.ts`
  - Allow new `cms_pages` created in GeoHive's Normal Pages CMS panel to render on `i-gymyouth.org` without adding new `.astro` files (strictly guarding against collisions with `/[country]`, `/events`, `/about`, etc.).
- [ ] **Chapter Geo Maps Integration (Future, Paired with GeoHive Geo Maps Panel):**
  - *Touches:* `igymweb/src/pages/[country].astro`, `igymweb/src/scripts/chapter-locator.ts`
  - Keep `/ca` `custom_html` served from GeoHive D1; as multi-chapter geological atlases are built in GeoHive, render structured GeoJSON/B2 layers directly inside `/[country].astro` via MapLibre GL instead of static `public/<iso2>/` bundles.

---

## Phase 4 — Retire Legacy Firestore & Static-Build Coupling
- [x] **Remove Build-Time Firestore Fallback (`src/lib/chapters.ts` & CI) — done 2026-12-12** (GeoHive sole source; `firestore-rest.js` retained for tests only):
  - *Touches:* `igymweb/src/lib/chapters.ts`, `igymweb/src/lib/firestore-rest.js`, `igymweb/.github/workflows/ci.yml`
  - Remove `src/lib/firestore-rest.js` fallback and `FIREBASE_SERVICE_ACCOUNT` / `GOOGLE_APPLICATION_CREDENTIALS` reads from `getChapters()`, keeping `CANADA_FALLBACK` only if desired for catastrophic offline resilience.
  - Remove `FIREBASE_SERVICE_ACCOUNT_IGYMWEB` secret usage from `.github/workflows/ci.yml` (the retired `geohive-deploy.yml` was deleted 2026-12-11).
- [x] **Decide Fate of `/get-involved` — DECIDED 2026-12-12: Option A (keep isolated Firestore drop-box)**; GeoHive-native move revisited only if triage tooling migrates off Firestore. Decision record:
  - *Touches:* `igymweb/src/pages/get-involved.astro`, `igymweb/src/lib/firebase.js`, `igymweb/firestore.rules`, `igymweb/src/pages/privacy.astro`
  - **Option A (Keep Current Isolation):** Keep `/get-involved` writing to `igymweb` Firestore `Applications` (with App Check `ReCaptchaEnterpriseProvider`) and only wire page copy to GeoHive `cms_pages("get-involved")` via SSR.
  - **Option B (100% GeoHive-Native):** Move `/get-involved` submissions to a Turnstile-protected GeoHive API (`POST /api/public/applications` -> D1 + email notifications), then remove `firebase` client dependency, `src/lib/firebase.js`, `firestore.rules`, `firebase.json`, and `.firebaserc` from `igymweb`, and update `/privacy` on both sites.
- [x] **Keep Intentionally Static (`prerender = true`) Where Appropriate — decided 2026-12-12:** 404 + privacy + get-involved remain prerendered (versioned in git); all GeoHive-backed pages are SSR.
  - *Touches:* `igymweb/src/pages/404.astro`, `igymweb/src/pages/privacy.astro`
  - Keep `src/pages/404.astro` (`dist/client/404.html`) prerendered as the static asset fallback.
  - Decide whether `src/pages/privacy.astro` stays prerendered (versioned in Git) or loads `cms_pages("privacy")` via SSR (alongside `geohive/src/pages/privacy.astro`).

---

## Phase 5 — Tests, CI & Docs Cleanup
- [x] **Update `tests/build.test.mjs` for Full SSR Coverage — done 2026-12-12** (home/about/youth-leaders/committee/past/preview SSR assertions in Workerd suite; expectedPrerendered updated):
  - *Touches:* `igymweb/tests/build.test.mjs`
  - Update `expectedPrerendered` once `/`, `/about`, `/youth-leaders`, `/i-gym-committee`, and `/events/past/igym-2025`+`2026` move off `dist/client/` static HTML.
  - Expand the `unstable_startWorker` + mock GeoHive server integration test to verify `/`, `/youth-leaders`, `/about`, `/i-gym-committee`, `/events/past/igym-2025`, `/events/past/igym-2026`, `caches.default` `HIT`/`MISS` order, and signed vs. unsigned `?preview=` enforcement.
- [x] **Update CI & Documentation — done 2026-12-12** (CI fail-loud step + timeout/concurrency; this sync):
  - *Touches:* `igymweb/README.md`, `geohive/TODO.md`, `PROJECT_CONTEXT.md`, `EXPANSION_CONTEXT.md`
  - Sync `igymweb/README.md`, `geohive/TODO.md`, `PROJECT_CONTEXT.md`, and `EXPANSION_CONTEXT.md` as each phase lands.
  - Keep manual GeoHive dispatch (`ci.yml` `workflow_dispatch` on `master`) scoped strictly to rebuilds (not CMS content updates, which are live via SSR).
