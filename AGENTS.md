# `igymweb` (`igymyouth/igymweb`) — Agent Execution Standards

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
