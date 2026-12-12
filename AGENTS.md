# `igymweb` (`igymyouth/igymweb`) — Agent Execution Standards

> Quick reference for standalone checkouts. The canonical multi-repo guide is the workspace root `AGENTS.md`.

## Quick Reference
- **Purpose:** Public I-GYM website (`https://i-gymyouth.org`) — Cloudflare Workers Hybrid SSR over static `ASSETS`, content from GeoHive `/api/public/*`, edge-cached with `s-maxage` + `caches.default`.
- **Stack:** Astro 7 (`output: "server"`, `imageService: "compile"`) + `@astrojs/cloudflare`, TypeScript strict, Wrangler 4, Node 24, MapLibre GL, Swiper, Firebase client (only `/get-involved`).
- **Key layout:** `src/lib/geohive.ts` (API client + safe Markdown), `src/middleware.ts` (CSP, redirects, edge cache), `src/pages/` (prerendered core + SSR `/[country]`, `/members/[slug]`, `/events/*`), `tests/build.test.mjs`.
- **Commands:** `npm ci` → `npm run cf-typegen` → `npm run lint` → `npm run build` → `npm test`; dev: `npm run dev`; Workerd preview: `npm run preview`.
- **Style:** 2 spaces, double quotes, semicolons, 100 cols; `PascalCase.astro` components, `kebab-case.ts` libs; design tokens `--stone/--paper/--ink/--rust`; never bundle `countries.geojson` (1.68 MB).
- **Tests:** one command (`npm test`) after a build; Workerd SSR suite uses a mock GeoHive HTTP server. All checks must pass before finishing.
- **Never:** add dependencies without asking, rewrite working code for style, delete/skip tests, commit secrets, bypass `caches.default` without a signed token, or deploy without approval.

## Branch & PR Workflow (`master` ruleset `29237421`, active since 2026-12-11)

- `master` is protected by ruleset **"master - PR required + CI gate"** (id `29237421`, bypass list empty): **all changes land via pull request** (0 approvals required), the **`verify_and_deploy`** status check (job in `.github/workflows/ci.yml`) must pass, branches must be **up to date** with `master` before merging (strict), **deletion** of `master` is blocked, and **non-fast-forward (force) pushes** to `master` are blocked.
- **Never commit or push directly to `master`.** Work on a feature/PR branch: commit locally there every turn (see below), push/open/update the PR only when the user asks, and merge only when `verify_and_deploy` is green on an up-to-date branch. If `master` has moved since the PR's last CI run, update the branch (merge `origin/master` locally or GitHub's Update branch) and wait for CI green again before merging — the ruleset blocks the merge until then, but nothing notifies you proactively.
- The required context name is the CI job name `verify_and_deploy`. If the job is renamed in `ci.yml`, update the ruleset's required context in the same turn (via `gh api repos/igymyouth/igymweb/rulesets/29237421`).
- No approvals/CODEOWNERS are required yet; adding them is a separate user decision.

## Mandatory End-of-Turn Documentation & Commit Rule
**Documentation sync is mandatory — every turn, no exceptions (root `AGENTS.md` §4.5).** A turn that leaves `TODO.md`/`README.md`/`../PROJECT_CONTEXT.md`/`../EXPANSION_CONTEXT.md` current-state stale (SHAs, ahead/push counts, test counts, deployed state) is incomplete; fix it in the same turn and commit with the code. Only exception: a purely read-only Q&A turn with no changes and no new verified state.
Before finishing **any** turn in `igymweb`:
1. **Update Tracking & Context Docs:**
   - Update `TODO.md` (`igymweb/TODO.md`) for any completed, added, or revised tasks.
   - Update `README.md` (`igymweb/README.md`) if routes, scripts, bindings, env vars, or project structure changed.
   - Update `../PROJECT_CONTEXT.md` and `../EXPANSION_CONTEXT.md` (when present in the parent workspace) with verified commit SHAs, route/caching state, and architectural notes.
   - Update `../geohive/TODO.md` if changes affect GeoHive integration, public API contracts, or deploy workflows.
2. **Legal & Compliance Sync:**
   - Any change to `/get-involved`, Firestore `Applications`, App Check, analytics, cookies, or GeoHive embeds must update `src/pages/privacy.astro` (and `../geohive/src/pages/privacy.astro` if cross-site data flow changes) in the same turn.
3. **Commit Every Turn's Repo Changes:**
   - Always stage and commit all intended changes in `igymweb` before ending the turn (`docs: ...`, `feat: ...`, `fix: ...`, etc.) and report the commit SHA. Commits land on the current working/PR branch — never directly on `master` (ruleset `29237421` rejects direct pushes).
   - Run `npm run cf-typegen`, `npm run check`, `npm run typecheck`, `npm run build`, and `npm test` before committing code/config changes.
   - Never commit `.env` or service account credentials, and do **not** `git push` unless explicitly asked.

## `igymweb`-Specific Guardrails
- **Raster media lives in GeoHive B2 public media, never in this repo** (migrated 2026-12-11, PR #22). Upload via GeoHive Media Library / `PUT /api/media/upload` (Public visibility; a D1 `media_assets` row is mandatory — B2-console uploads 404), keep derivatives small (<~350 KB; the worker→B2 stream path fails above ~500 KB), and reference them from `src/data/*-media` manifests (`site-media.ts`, `stories-gallery.json`, `feature-media.json`, `outlines-media.json`, `outreach-media.json`, `mentors-media.json`) via `resolveGeoHiveUrl()`. `scripts/lint.mjs` rejects raster binaries under `src/media/` and `public/ca/photos/`. Canada's atlas photos are referenced by absolute URL from `public/ca/geological-sites-of-canada.html`.
- Keep `src/data/countries.geojson` and `src/data/countries-detail.geojson` out of the Cloudflare Worker bundle.
- Guard `caches.default` and Cloudflare's `100k req/day` Worker quota: verify signed tokens before bypassing edge cache on preview params.
- Preserve dual licensing (`GPL-3.0-only` source code + `CC BY-SA 4.0` content/media).
