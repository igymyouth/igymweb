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

## Mandatory End-of-Turn Documentation & Commit Rule
Before finishing **any** turn in `igymweb`:
1. **Update Tracking & Context Docs:**
   - Update `TODO.md` (`igymweb/TODO.md`) for any completed, added, or revised tasks.
   - Update `README.md` (`igymweb/README.md`) if routes, scripts, bindings, env vars, or project structure changed.
   - Update `../PROJECT_CONTEXT.md` and `../EXPANSION_CONTEXT.md` (when present in the parent workspace) with verified commit SHAs, route/caching state, and architectural notes.
   - Update `../geohive/TODO.md` if changes affect GeoHive integration, public API contracts, or deploy workflows.
2. **Legal & Compliance Sync:**
   - Any change to `/get-involved`, Firestore `Applications`, App Check, analytics, cookies, or GeoHive embeds must update `src/pages/privacy.astro` (and `../geohive/src/pages/privacy.astro` if cross-site data flow changes) in the same turn.
3. **Commit Every Turn's Repo Changes:**
   - Always stage and commit all intended changes in `igymweb` before ending the turn (`docs: ...`, `feat: ...`, `fix: ...`, etc.) and report the commit SHA.
   - Run `npm run cf-typegen`, `npm run check`, `npm run typecheck`, `npm run build`, and `npm test` before committing code/config changes.
   - Never commit `.env` or service account credentials, and do **not** `git push` unless explicitly asked.

## `igymweb`-Specific Guardrails
- Keep `src/data/countries.geojson` and `src/data/countries-detail.geojson` out of the Cloudflare Worker bundle.
- Guard `caches.default` and Cloudflare's `100k req/day` Worker quota: verify signed tokens before bypassing edge cache on preview params.
- Preserve dual licensing (`GPL-3.0-only` source code + `CC BY-SA 4.0` content/media).
